# 🧠 MemoraAI — Architecture & Revision Guide

This document summarizes the current state of **MemoraAI** (Backend) so you can revise the architecture, APIs, and core logic anytime.

---

## 1. High-Level Architecture (Dual-Database + RAG)

MemoraAI uses two databases working together:
1. **MongoDB Atlas (NoSQL):** Stores the full document text, filename (`title`), and `userid`. Gives each document a unique `_id`.
2. **ChromaDB (Vector Database):** Stores small, overlapping **chunks** of each document along with their mathematical **embeddings** (vectors) and `doc_id` metadata linking back to MongoDB.

### Data Flow
```text
[Upload PDF] 
   ➔ Read bytes in RAM (no disk I/O)
   ➔ Extract text with PyMuPDF
   ➔ Save full document in MongoDB ➔ get `inserted_id`
   ➔ Split text into overlapping chunks (500 chars, 50 overlap)
   ➔ Store chunks + `doc_id` in ChromaDB (auto-embedded with all-MiniLM-L6-v2)

[Ask Question]
   ➔ Query ChromaDB for top 3 semantically closest chunks
   ➔ Combine chunks into a grounded prompt
   ➔ Send prompt + question to Gemini 3.1 Flash Lite (via OpenRouter)
   ➔ Return AI answer + source citations
```

---

## 2. Project Files (`Backend/`)

| File | Responsibility |
|---|---|
| `main.py` | FastAPI app, CORS middleware, startup/shutdown hooks, and all HTTP routes. |
| `database.py` | Async MongoDB Atlas connection using `motor` (`AsyncIOMotorClient`). |
| `models.py` | Pydantic schemas (`NoteCreate`, `Noteresponse`) for request/response validation. |
| `services.py` | Core AI/RAG logic: `chunk_text`, `store_chunks_in_chroma`, `query_chroma`, `generate_rag_answer`. |
| `.env` | Stores `MONGODB_URL` and `GEMINI_API_KEY` (OpenRouter key). |

---

## 3. API Endpoints Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Checks if the FastAPI server is running. |
| `POST` | `/api/document` | Saves a plain text note (`NoteCreate`) to MongoDB with `userid="user_123"`. |
| `GET` | `/api/document/{userid}` | Fetches all notes/documents for a user from MongoDB (returns `{"Notes": [...]}`). |
| `PUT` | `/api/document/{id}` | Updates a note's `title` by MongoDB `ObjectId`. |
| `DELETE` | `/api/document/{id}` | Deletes a note from MongoDB by `ObjectId`. |
| `POST` | `/api/upload/` | Accepts a PDF (`UploadFile`), extracts text, saves to MongoDB, chunks & indexes into ChromaDB. |
| `GET` | `/api/search/?query=...` | Returns the top 3 raw matching text chunks + metadata from ChromaDB (no LLM call). |
| `GET` | `/api/ask/?question=...` | Full RAG: retrieves top 3 chunks from ChromaDB and generates an answer using Gemini 3.1 Flash Lite. |

---

## 4. Core Logic & Key Code Snippets

### A. In-Memory PDF Extraction (`main.py`)
Instead of saving uploaded files to the hard drive, we read the raw bytes directly in RAM and pass them to `pymupdf`:
```python
file_bytes = await file.read()
pdf_document = pymupdf.open(stream=file_bytes, filetype="pdf")
extracted_text = ""
for page in pdf_document:
    extracted_text += page.get_text()
```

### B. Sliding-Window Chunking (`services.py`)
We split long text into 500-character chunks with a **50-character overlap** so sentences aren't cut in half without context:
```python
def chunk_text(text: str, chunk_size: int = 500, chunk_overlap: int = 50) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - chunk_overlap
    return chunks
```

### C. Linking MongoDB & ChromaDB (`services.py`)
Each chunk gets a unique ID (`{doc_id}_chunk_{i}`) and metadata (`filename`, `doc_id`, `chunk_index`) so we always know which MongoDB document a chunk came from:
```python
ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
metadatas = [{"filename": filename, "doc_id": doc_id, "chunk_index": i} for i in range(len(chunks))]
document_collection.add(documents=chunks, metadatas=metadatas, ids=ids)
```

### D. RAG Answer Generation (`services.py`)
We join the top 3 retrieved chunks into `context`, instruct the LLM to answer **only** from that context, and call OpenRouter (`google/gemini-3.1-flash-lite` pinned to `google-ai-studio` with `max_tokens: 1000`).

---

## 5. How to Run Locally

**Backend:**
```powershell
cd d:\Shv\Workspace-2026\projects\MemoraAI\Backend
.\venv\Scripts\activate
uvicorn main:app --reload
```
- Swagger Docs: `http://localhost:8000/docs`

**Frontend:**
```powershell
cd d:\Shv\Workspace-2026\projects\MemoraAI\frontend
npm run dev
```
- App URL: `http://localhost:3000`
