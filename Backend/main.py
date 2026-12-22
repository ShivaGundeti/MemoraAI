
import os
from datetime import datetime, timezone
from anyio import current_effective_deadline
import pymupdf
from fastapi import HTTPException , FastAPI, UploadFile, File, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
import database
from models import DocumentCreate, UserRegister, UserLogin
from bson import ObjectId
from bson.errors import InvalidId
from services import chunk_text, store_chunks_in_chroma,query_chroma,generate_rag_answer, hash_password, verify_password, create_access_token, get_current_user, classify_document_folder, upload_files_to_cloudinary, delete_chunks_from_chroma, delete_file_from_cloudinary, describe_image_with_ai


app = FastAPI()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
IS_PROD = FRONTEND_URL.startswith("https://")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    await database.connect()

@app.on_event("shutdown")
async def shutdown():
    await database.close()

@app.get("/health")
async def health():
    return {"status": "ok", "message": "MemoraAI backend is running!"}

@app.post("/api/document")
async def create_document(doc: DocumentCreate, current_user: str = Depends(get_current_user)):
    doc_dict = doc.model_dump()
    doc_dict["userid"] = current_user
    await database.db.documents.insert_one(doc_dict)
    return {"message": "Document Saved!!"} 

@app.get("/api/document")
async def get_documents(current_user: str = Depends(get_current_user)):

    cursor = database.db.documents.find({"userid":  current_user})
    documents = await cursor.to_list(length=100)
    for doc in documents:
        doc["_id"] = str(doc["_id"])
    return {"Documents": documents}


@app.get("/api/auth/me")
async def get_user(current_user: str = Depends(get_current_user)):
    try:
        user = await database.db.user.find_one({"_id": ObjectId(current_user)}, {"password": 0})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        user["_id"] = str(user["_id"])
        return {"User": user}
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid user ID")

@app.put("/api/document/{id}")
async def update_document(doc: DocumentCreate, id: str):
    try:
        updated_doc = await database.db.documents.update_one(
            {"_id": ObjectId(id)},
            {"$set": {"title": doc.title}}
        )
        if updated_doc.modified_count == 0:
            raise HTTPException(status_code=404, detail="Document Not Found!!")
        return {"Message": "Updated Document successfully"}
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid Document ID")

@app.delete("/api/document/{id}")
async def delete_document(id: str, current_user: str = Depends(get_current_user)):
    try:
        doc = await database.db.documents.find_one({"_id": ObjectId(id), "userid": current_user})
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        delete_chunks_from_chroma(id)
        if doc.get("file_url"):
            delete_file_from_cloudinary(doc["file_url"])
        deleted_doc = await database.db.documents.delete_one({"_id": ObjectId(id), "userid": current_user})
        if deleted_doc.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Document not found")
        return {"Message": "Deleted Successfully"}
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid ID")


@app.post("/api/upload")
async def upload_document(file: UploadFile = File(), current_user: str = Depends(get_current_user)):
    try:
        file_bytes = await file.read()
        filename_lower = (file.filename or "").lower()
        extracted_text = ""

        upload_to_cloud = upload_files_to_cloudinary(file_bytes, file.filename)

        if filename_lower.endswith(".pdf"):
            pdf_document = pymupdf.open(stream=file_bytes, filetype="pdf")
            for page in pdf_document:
                extracted_text += page.get_text()
        elif filename_lower.endswith((".txt", ".md", ".csv", ".json")):
            extracted_text = file_bytes.decode("utf-8", errors="ignore")
        elif filename_lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
            extracted_text = await describe_image_with_ai(upload_to_cloud, file.filename)
        else:
            extracted_text = f"Media or binary file: {file.filename}"

        if not extracted_text.strip():
            extracted_text = f"Uploaded file: {file.filename}"

        existing_folders = await database.db.documents.distinct("folder", {"userid": current_user})
        folder_name = await classify_document_folder(file.filename, extracted_text[:500], existing_folders)

        doc_dict = {
            "title": file.filename,
            "content": extracted_text,
            "userid": current_user,
            "folder": folder_name,
            "file_url": upload_to_cloud,
        }
        result = await database.db.documents.insert_one(doc_dict)
        chunks = chunk_text(extracted_text)
        store_chunks_in_chroma(
            chunks=chunks,
            filename=file.filename,
            doc_id=str(result.inserted_id),
            user_id=current_user,
            file_url=upload_to_cloud,
        )
        return {"success": "Uploaded File Successfully", "folder": folder_name}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")

@app.get("/api/search")
async def search_documents(query: str,current_user: str = Depends(get_current_user)):
    results = query_chroma(query_text=query, n_results=3,user_id=current_user)
    return {
        "query": query,
        "results": results["documents"][0],
        "metadatas": results["metadatas"][0]
    }

@app.get("/api/ask")
async def ask_ai(question: str, chat_id: str | None = None, current_user: str = Depends(get_current_user)):
    try:
        chroma_results = query_chroma(query_text=question, n_results=3, user_id=current_user)
        relevant_chunks = chroma_results["documents"][0] if chroma_results.get("documents") else []
        if not relevant_chunks:
            return {
                "question": question,
                "answer": "No documents indexed yet. Upload a file to your workspace first!",
                "sources": [],
                "chat_id": chat_id,
            }

        ai_answer = await generate_rag_answer(query=question, context_chunks=relevant_chunks)
        sources = chroma_results["metadatas"][0]
        now = datetime.now(timezone.utc)
        user_msg = {"role": "user", "content": question}
        ai_msg = {"role": "assistant", "content": ai_answer, "sources": sources}

        if chat_id:
            try:
                await database.db.chats.update_one(
                    {"_id": ObjectId(chat_id), "userid": current_user},
                    {
                        "$push": {"messages": {"$each": [user_msg, ai_msg]}},
                        "$set": {"updated_at": now},
                    },
                )
            except InvalidId:
                chat_id = None

        if not chat_id:
            chat_doc = {
                "userid": current_user,
                "title": question[:40],
                "messages": [user_msg, ai_msg],
                "updated_at": now,
            }
            inserted = await database.db.chats.insert_one(chat_doc)
            chat_id = str(inserted.inserted_id)

        return {
            "question": question,
            "answer": ai_answer,
            "sources": sources,
            "chat_id": chat_id,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI query failed: {str(e)}")


@app.get("/api/chats")
async def get_chats(current_user: str = Depends(get_current_user)):
    cursor = database.db.chats.find({"userid": current_user}).sort("updated_at", -1)
    chats = await cursor.to_list(length=50)
    for chat in chats:
        chat["_id"] = str(chat["_id"])
    return {"Chats": chats}


# User Authentication
@app.post("/api/auth/register")
async def Register(register_payload:UserRegister):
    existing_email = await database.db.user.find_one({"email":register_payload.email})
    if(existing_email):
        raise HTTPException(status_code=400,detail="Email already registered")
    hashed_password = hash_password(register_payload.password)
    register = register_payload.model_dump()
    register["password"] = hashed_password
    await database.db.user.insert_one(register)
    return {"Success":True,"Message":"User Registered Successfully"}


@app.post("/api/auth/login")
async def Login(login_payload:UserLogin,response:Response):
    User = await database.db.user.find_one({"email":login_payload.email})
    isPasswordMatch = False
    if User:
        isPasswordMatch = verify_password(login_payload.password,User["password"])
    else:
        raise HTTPException(status_code=400,detail="User not found")
    if not isPasswordMatch:
        raise HTTPException(status_code=400,detail="Password is incorrect")
    access_token = create_access_token({"sub": str(User["_id"])})
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        max_age=3600,
        samesite="none" if IS_PROD else "lax",
        secure=IS_PROD,
    )
    return {"message": "Login successful"}


@app.post("/api/auth/logout")
async def logout(response:Response):
    response.delete_cookie(
        "access_token",
        samesite="none" if IS_PROD else "lax",
        secure=IS_PROD,
    )
    return {"Success":True,"Message":"Logout successful"}


