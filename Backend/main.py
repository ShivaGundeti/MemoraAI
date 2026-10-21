import pymupdf
from fastapi import HTTPException , FastAPI, UploadFile, File
import database
from models import NoteCreate
from bson import ObjectId
from bson.errors import InvalidId
from services import chunk_text, store_chunks_in_chroma,query_chroma,generate_rag_answer


app = FastAPI()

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
async def create_note(note: NoteCreate):
    note_dict = note.model_dump()
    note_dict["userid"] = "user_123"
    await database.db.notes.insert_one(note_dict)
    return {"message": "Notes Saved!!"} 

@app.get("/api/document/{userid}")
async def get_note(userid: str):
 
        cursor = database.db.notes.find({"userid": userid})
        documents = await cursor.to_list(length=100)
        print(len(documents))
        if len(documents) == 0:
            raise HTTPException(status_code=404,detail="Notes not found")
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
async def upload_document(file:UploadFile = File()):
    file_bytes = await file.read()
    pdf_document = pymupdf.open(stream=file_bytes,filetype="pdf")
    # print(pdf_document)
    extracted_text = ""
    for page in pdf_document:
        extracted_text += page.get_text()
    note_dict = {"title": file.filename,"content":extracted_text,"userid":"user_123"}
    result = await database.db.notes.insert_one(note_dict)
    chunks = chunk_text(extracted_text)
    store_chunks_in_chroma(chunks=chunks,filename=file.filename,doc_id=str(result.inserted_id))
    return {"success":"Uploaded File Successfully"}

@app.get("/api/search/")
async def search_documents(query: str):
    results = query_chroma(query_text=query, n_results=3)
    return {
        "query": query,
        "results": results["documents"][0],
        "metadatas": results["metadatas"][0]
    }

@app.get("/api/ask/")
async def ask_ai(question: str):
    # 1. Retrieve the top 3 relevant chunks from ChromaDB
    chroma_results = query_chroma(query_text=question, n_results=3)
    relevant_chunks = chroma_results["documents"][0]
    
    # 2. Ask Gemini (via OpenRouter) to answer using those chunks
    ai_answer = await generate_rag_answer(query=question, context_chunks=relevant_chunks)
    
    # 3. Return the AI answer + the sources it used
    return {
        "question": question,
        "answer": ai_answer,
        "sources": chroma_results["metadatas"][0]
    }
