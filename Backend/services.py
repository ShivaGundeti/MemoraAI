import chromadb

chroma_client = chromadb.PersistentClient(path="./chroma_data")

document_collection = chroma_client.get_or_create_collection(name="documents")


def chunk_text(text:str,chunk_size: int = 500,chunk_overlap: int = 50) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        chunks.append(chunk)
        start += chunk_size - chunk_overlap
    return chunks

def store_chunks_in_chroma(chunks: list[str], filename: str, doc_id: str):
   
    if not chunks:
        return
    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{"filename": filename, "doc_id": doc_id, "chunk_index": i} for i in range(len(chunks))]
    document_collection.add(
        documents=chunks,
        metadatas=metadatas,
        ids=ids
    )
def query_chroma(query_text: str, n_results: int = 3):
    """
    Finds the top `n_results` most semantically similar chunks to `query_text`.
    """
    results = document_collection.query(
        query_texts=[query_text],
        n_results=n_results
    )
    return results

import os
import httpx
from dotenv import load_dotenv
from fastapi import HTTPException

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

