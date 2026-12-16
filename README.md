# 🧠 MemoraAI

> **🚀 Status: Active Development**  
> *Core RAG (Retrieval-Augmented Generation) & Knowledge Retrieval Engine is live!*

MemoraAI is an intelligent second-brain and knowledge-base assistant. It allows users to store personal notes and documents (PDFs, docs), performs sliding-window chunking, indexes them into a vector database, and answers queries using state-of-the-art LLMs with verifiable source citations.

---

## 🛠️ Technology Stack

**Backend & Storage:**
*   🐍 **Python 3.14** - Core runtime
*   ⚡ **FastAPI** - High-performance asynchronous REST API framework
*   🍃 **MongoDB Atlas (Motor)** - Primary NoSQL database for document & metadata persistence
*   🔮 **ChromaDB** - Persistent vector database for semantic chunk embeddings
*   📑 **PyMuPDF (Fitz)** - High-speed in-memory PDF parsing and text extraction

**AI & LLM Pipeline:**
*   🧮 **all-MiniLM-L6-v2 (ONNX)** - Local lightweight embedding model for vector search
*   🤖 **OpenRouter / Gemini 3.1 Flash Lite** - LLM inference with grounding on retrieved chunks

**Frontend:**
*   ⚛️ **Next.js & React** - Modern web interface (`frontend/`)
*   🎨 **Tailwind CSS** - Clean, responsive dashboard UI

---

## 🚀 Key Features Implemented

### 1. Document & Note CRUD (MongoDB)
- [x] Asynchronous MongoDB Atlas connection via Motor.
- [x] Strict data validation using Pydantic schemas.
- [x] Full REST CRUD endpoints (`GET`, `POST`, `PUT`, `DELETE`) with HTTP exception handling.

### 2. In-Memory PDF Ingestion
- [x] Multipart file upload (`POST /api/upload/`).
- [x] In-memory byte streaming (no temporary files on disk) for optimal I/O performance.
- [x] Automated text extraction across multi-page PDF documents using PyMuPDF.

### 3. Sliding-Window Text Chunking
- [x] Overlapping character window algorithm (`chunk_size=500`, `overlap=50`) in `services.py` to preserve semantic continuity across chunk boundaries.

### 4. Vector Semantic Search & RAG
- [x] Persistent ChromaDB vector collection with multi-tenant `user_id` isolation.
- [x] Automated relational linking between MongoDB document IDs and ChromaDB chunk metadata.
- [x] Fast semantic search endpoint (`GET /api/search/?query=...`).
- [x] Full RAG pipeline (`GET /api/ask/?question=...`) combining vector retrieval + Gemini 3.1 Flash Lite synthesis with source attribution.

### 5. Authentication & Security
- [x] User registration & login (`bcrypt` one-way password hashing).
- [x] Stateless JWT authentication stored in `HttpOnly` cookies.
- [x] Protected routes via FastAPI `Depends(get_current_user)` dependency injection.

---

## 📡 API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Server health check |
| `POST` | `/api/auth/register` | Register a new user (`bcrypt` hashed password) |
| `POST` | `/api/auth/login` | Login and set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Clear JWT cookie |
| `POST` | `/api/document` | Create a new text note (Protected) |
| `GET` | `/api/document` | Retrieve all notes for the logged-in user (Protected) |
| `PUT` | `/api/document/{id}` | Update note by ID |
| `DELETE` | `/api/document/{id}` | Delete note by ID |
| `POST` | `/api/upload/` | Ingest PDF, extract text, chunk & index into ChromaDB (Protected) |
| `GET` | `/api/search/?query={q}` | Semantic vector search across user's indexed chunks (Protected) |
| `GET` | `/api/ask/?question={q}` | Ask AI questions grounded in user's documents (Protected) |

---

## ⚙️ Quickstart

### 1. Setup Virtual Environment & Dependencies
```powershell
cd Backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt # or install fastapi, motor, pymupdf, chromadb, httpx, python-dotenv
```

### 2. Environment Variables (`Backend/.env`)
```env
MONGODB_URL=your_mongodb_connection_string
GEMINI_API_KEY=your_openrouter_or_gemini_api_key
```

### 3. Run Development Server
```powershell
uvicorn main:app --reload
```
Interactive API docs available at: `http://localhost:8000/docs`

---

## 🔜 Next Steps
- [ ] Multi-document filtering by `userid` in ChromaDB
- [ ] Next.js Frontend chat interface with document upload & citations UI
