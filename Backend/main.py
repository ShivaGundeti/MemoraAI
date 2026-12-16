
import pymupdf
from fastapi import HTTPException , FastAPI, UploadFile, File, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
import database
from models import NoteCreate,UserRegister, UserLogin
from bson import ObjectId
from bson.errors import InvalidId
from services import chunk_text, store_chunks_in_chroma,query_chroma,generate_rag_answer, hash_password, verify_password, create_access_token, get_current_user


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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
async def create_note(note: NoteCreate, current_user: str = Depends(get_current_user)):
    note_dict = note.model_dump()
    note_dict["userid"] = current_user
    await database.db.notes.insert_one(note_dict)
    return {"message": "Notes Saved!!"} 

@app.get("/api/document")
async def get_note(current_user: str = Depends(get_current_user)):

    cursor = database.db.notes.find({"userid":  current_user})
    documents = await cursor.to_list(length=100)
    for doc in documents:
        doc["_id"] = str(doc["_id"])
    return {"Notes": documents}



@app.put("/api/document/{id}")
async def update_notes(note: NoteCreate,id: str):
    try:
        updateNotes = await database.db.notes.update_one(
            {"_id": ObjectId(id)},
            {"$set":{"title":note.title}}
        )
        if updateNotes.modified_count == 0:
            raise HTTPException(status_code=404,detail="Notes Not Found!!")
        return {"Message":"Updated Notes successfully"}
    except InvalidId:
        raise HTTPException(status_code=400,detail="Invalid Notes ID")

@app.delete("/api/document/{id}")
async def delete_note(id:str):
    try: 
        deleteNote = await database.db.notes.delete_one({"_id":ObjectId(id)})
        if deleteNote.deleted_count == 0:
            raise HTTPException(status_code=404,detail="Notes not found")
        return {"Message":"Deleted Successfully"}
    except InvalidId:
        raise HTTPException(status_code=400,detail="Invalid ID")


@app.post("/api/upload/")
async def upload_document(file:UploadFile = File(),current_user: str = Depends(get_current_user)):
    file_bytes = await file.read()
    pdf_document = pymupdf.open(stream=file_bytes,filetype="pdf")
    extracted_text = ""
    for page in pdf_document:
        extracted_text += page.get_text()
    note_dict = {"title": file.filename,"content":extracted_text,"userid":current_user}
    result = await database.db.notes.insert_one(note_dict)
    chunks = chunk_text(extracted_text)
    store_chunks_in_chroma(chunks=chunks,filename=file.filename,doc_id=str(result.inserted_id),user_id=current_user)
    return {"success":"Uploaded File Successfully"}

@app.get("/api/search/")
async def search_documents(query: str,current_user: str = Depends(get_current_user)):
    results = query_chroma(query_text=query, n_results=3,user_id=current_user)
    return {
        "query": query,
        "results": results["documents"][0],
        "metadatas": results["metadatas"][0]
    }

@app.get("/api/ask/")
async def ask_ai(question: str,current_user: str = Depends(get_current_user)):
   
    chroma_results = query_chroma(query_text=question, n_results=3,user_id=current_user)
    relevant_chunks = chroma_results["documents"][0]
   
    ai_answer = await generate_rag_answer(query=question, context_chunks=relevant_chunks)
    return {
        "question": question,
        "answer": ai_answer,
        "sources": chroma_results["metadatas"][0]
    }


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
    response.set_cookie(key="access_token",value=access_token,httponly=True,samesite="lax")
    return {"message": "Login successful"}


@app.post("/api/auth/logout")
async def logout(response:Response):
    response.delete_cookie("access_token")
    return {"Success":True,"Message":"Logout successful"}


