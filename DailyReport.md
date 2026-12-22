# 🚀 MemoraAI - Daily Progress Report

## 📅 Date: September 15, 2026
**Goal:** Define the product architecture, set up the FastAPI backend, and establish the MongoDB connection.

---

## 🏗️ 1. Architecture & System Design (Phase 0)
We successfully defined the **Minimum Viable Product (MVP)**:
- **Core Feature:** Users can upload, view, edit, and delete Text Notes. A chatbot can semantically search and retrieve these notes.
- **Why Text First?** It's the foundation of all NLP. Perfecting text search makes adding PDFs and Images (OCR) later much easier.
- **Dual-Database Pattern:** 
  - **MongoDB:** The "Source of Truth" storing the actual text content and metadata.
  - **ChromaDB:** The Vector Database used *only* as a search index for semantic retrieval.

---

## 💻 2. Backend Foundation (Phase 1)
We built the backend foundation using "API-First Design" principles.

### Commands Run:
```powershell
mkdir MemoraAi\backend
cd MemoraAi\backend
python -m venv venv
.\venv\Scripts\activate
pip install fastapi uvicorn
```

### 🐛 Bugs Squashed:
- **The `cd` script error:** Tried to `cd` into the activate script instead of executing it.
- **The Python script error:** Tried to run a PowerShell shell script with the Python interpreter.
- **The `venv` folder trap:** Accidentally created `main.py` inside the `venv` folder instead of the root `Backend` folder.
- **The Uvicorn Import error:** Learned that `uvicorn main:app` requires the `<module>:<attribute>` format.

---

## 🗄️ 3. Database & Data Modeling (Phase 3)
We established a connection to MongoDB Atlas and created our first Pydantic model.

### Commands Run:
```powershell
pip install "motor[srv]" python-dotenv
```

### Concepts Mastered:
1.  **Lazy Creation:** MongoDB doesn't actually create databases/collections until data is inserted. An empty dashboard is normal!
2.  **The "Fail Fast" Principle:** Writing an explicit `await client.admin.command('ping')` on startup ensures the server crashes immediately if the database is down, rather than failing silently later.
3.  **Python Variable Scope:** Learned why we must use the `global` keyword when modifying global variables inside a function (to prevent variable shadowing).
4.  **Pydantic (`BaseModel`):** The "Bouncer" of the API. It validates incoming JSON payloads and throws a `422 Unprocessable Entity` error before bad data can touch our logic.

### 📝 Code Accomplished:
- Created `.env` file with MongoDB SRV URL.
- Created `main.py` with `@app.on_event("startup")` and health check endpoints.
- Created `database.py` with asynchronous motor connection logic.
- Created `models.py` with the `NoteCreate` Pydantic model.
- Created the POST `/api/document` route and successfully tested it with Postman!

---

**Next Steps for Tomorrow:**
Take the Pydantic data from the `POST /api/document` route and insert it into MongoDB!
