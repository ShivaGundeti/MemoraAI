
import cloudinary
import cloudinary.uploader
import jwt
import bcrypt
import chromadb
from datetime import datetime, timedelta, timezone
import os
import httpx
from dotenv import load_dotenv
from fastapi import HTTPException, Request
from urllib.parse import urlparse
import re
chroma_client = chromadb.PersistentClient(path="./chroma_data")

document_collection = chroma_client.get_or_create_collection(name="documents")

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET_KEY"),
    secure=True,
)

def hash_password(password: str) -> str:
    encoded_password = password.encode('utf-8')
    hashed_password = bcrypt.hashpw(encoded_password, bcrypt.gensalt())
    return hashed_password.decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    to_encode["exp"] = datetime.now(timezone.utc) + timedelta(minutes=1)
    token = jwt.encode(to_encode, os.getenv("SECRET_KEY_JWT"), algorithm="HS256")
    return token

def get_current_user(request: Request) -> str:
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Unauthorized user")
    try:
        decode_token = jwt.decode(token, os.getenv("SECRET_KEY_JWT"), algorithms=["HS256"])
        return decode_token["sub"]
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


def chunk_text(text:str,chunk_size: int = 500,chunk_overlap: int = 50) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        chunks.append(chunk)
        start += chunk_size - chunk_overlap
    return chunks

def store_chunks_in_chroma(chunks: list[str], filename: str, doc_id: str, user_id: str, file_url: str = ""):
   
    if not chunks:
        return
    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [
        {"filename": filename, "doc_id": doc_id, "chunk_index": i, "user_id": user_id, "file_url": file_url}
        for i in range(len(chunks))
    ]
    document_collection.add(
        documents=chunks,
        metadatas=metadatas,
        ids=ids,
    )
def query_chroma(query_text: str, user_id: str, n_results: int = 3):
    """
    Finds the top `n_results` most semantically similar chunks to `query_text`.
    """
    results = document_collection.query(
        query_texts=[query_text],
        n_results=n_results,
        where={"user_id": user_id}
    )
    return results

def delete_chunks_from_chroma(doc_id:str):
    doc = document_collection.delete(where={"doc_id":doc_id})
    return doc

async def describe_image_with_ai(image_url: str, filename: str) -> str:
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": "google/gemini-3.1-flash-lite",
        "max_tokens": 300,
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "Describe this image in detail (people, clothing, colors, objects, visible text, and setting) so a user can search for it later.",
                    },
                    {"type": "image_url", "image_url": {"url": image_url}},
                ],
            }
        ],
        "provider": {"only": ["google-ai-studio"], "allow_fallbacks": False},
    }
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=30.0,
            )
            data = response.json()
            if "error" in data:
                return f"Image file: {filename}"
            return data["choices"][0]["message"]["content"].strip()
    except Exception:
        return f"Image file: {filename}"


# cloudinary uploads

def upload_files_to_cloudinary(file_bytes: bytes,filename: str):
    result =  cloudinary.uploader.upload(file_bytes,resource_type="auto",folder="memora_files")
    return result["secure_url"]

def delete_file_from_cloudinary(file_url:str):
    path = urlparse(file_url).path

    public_id = path.split("/upload/", 1)[1]

    public_id = re.sub(r"^v\d+/", "", public_id)

    public_id = re.sub(r"\.[^/.]+$", "", public_id)

    result = cloudinary.uploader.destroy(public_id,resource_type="raw")
    return result


load_dotenv()

OPENROUTER_API_KEY = os.getenv("GEMINI_API_KEY")

async def generate_rag_answer(query: str, context_chunks: list[str]) -> str:
    """
    Combines context chunks with the user's question and calls OpenRouter
    with google/gemini-3.1-flash-lite pinned to google-ai-studio.
    """
    context = "\n\n---\n\n".join(context_chunks)
    
    prompt = f"""You are a helpful AI assistant for MemoraAI. 
Answer the user's question based ONLY on the provided context below. 
If the answer cannot be found in the context, truthfully say: "I couldn't find the answer in the uploaded documents."

Context:
{context}

Question:
{query}
"""

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }
    
    payload = {
        "model": "google/gemini-3.1-flash-lite",
        "max_tokens": 1000,
        "messages": [
            {"role": "user", "content": prompt}
        ],
        "provider": {
            "only": ["google-ai-studio"],
            "allow_fallbacks": False
        }
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
            timeout=30.0
        )
        data = response.json()
        if "error" in data:
            raise HTTPException(status_code=500, detail=data["error"])
        return data["choices"][0]["message"]["content"]



async def classify_document_folder(filename: str, text_preview: str, existing_folders: list[str]) -> str:
    prompt = f"""You are a smart file organizer for MemoraAI.
Given a filename, a preview of its content, and a list of existing folders:
- If the document fits one of the existing folders, return that EXACT folder name.
- Otherwise, create a clean 1-2 word category folder name (e.g. Resumes, Certificates, Invoices, Notes).
- Return ONLY the folder name. No quotes, no punctuation, no extra text.

Existing Folders: {existing_folders}
Filename: {filename}
Content Preview: {text_preview}
"""

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": "google/gemini-3.1-flash-lite",
        "max_tokens": 20,
        "messages": [
            {"role": "user", "content": prompt}
        ],
        "provider": {
            "only": ["google-ai-studio"],
            "allow_fallbacks": False
        }
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=30.0
            )
            data = response.json()
            if "error" in data:
                return "General"
            folder = data["choices"][0]["message"]["content"].strip()
            return folder if folder else "General"
    except Exception:
        return "General"






