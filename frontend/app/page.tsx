"use client";

import { useState, useEffect } from "react";
import axios from "axios";

export default function Home() {
  const [files, setFiles] = useState<{ _id: string; title: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [userq, setUserq] = useState("");
  const [airesponse, setAiresponse] = useState("");
  const [sources, setSources] = useState<{ filename: string; chunk_index: number }[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);

  // Fetch all documents for this user
  const fetchFiles = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/document/user_123");
      setFiles(res.data.Notes || []);
    } catch (err) {
      console.log("No documents yet or error fetching", err);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  // Upload Handler
  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.[0]) return;
    setUploading(true);

    const formdata = new FormData();
    formdata.append("file", event.target.files[0]);

    try {
      await axios.post("http://localhost:8000/api/upload/", formdata);
      await fetchFiles(); // Refresh files list!
    } catch (err) {
      console.error("Upload error", err);
    } finally {
      setUploading(false);
      // Reset input value so user can upload same file if needed
      event.target.value = "";
    }
  };

  // Ask AI Handler
  const talktoAI = async () => {
    if (!userq.trim()) return;
    setLoadingAi(true);
    setAiresponse("");

    try {
      const res = await axios.get(
        `http://localhost:8000/api/ask/?question=${encodeURIComponent(userq)}`
      );
      setAiresponse(res.data.answer);
      setSources(res.data.sources || []);
    } catch (err) {
      setAiresponse("Error getting response from AI.");
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans">
      {/* 1. SIDEBAR */}
      <aside className="w-64 bg-slate-950 border-r border-slate-800 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <span className="text-2xl">🧠</span>
            <h1 className="text-xl font-bold tracking-tight">MemoraAI</h1>
          </div>

          <nav className="space-y-2">
            <button className="w-full text-left px-4 py-2.5 rounded-xl bg-blue-600/20 text-blue-400 font-medium flex items-center gap-2">
              <span>📁</span> Documents
            </button>
            <button className="w-full text-left px-4 py-2.5 rounded-xl text-slate-400 hover:bg-slate-900 transition flex items-center gap-2">
              <span>💬</span> AI Assistant
            </button>
          </nav>
        </div>

        <div className="text-xs text-slate-500 border-t border-slate-800 pt-4 flex items-center justify-between">
          <span>Backend</span>
          <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Connected
          </span>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Navbar */}
        <header className="h-16 border-b border-slate-800 bg-slate-950/50 backdrop-blur px-8 flex items-center justify-between">
          <h2 className="font-semibold text-slate-300">Workspace / Second Brain</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-400">user_123</span>
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-bold text-xs text-white shadow-lg shadow-blue-500/20">
              U
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <main className="flex-1 overflow-y-auto p-8 space-y-8">
          {/* Section A: Upload & Files Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Uploaded Documents</h3>
                <p className="text-sm text-slate-400">
                  Files processed, chunked, and indexed into ChromaDB vector memory.
                </p>
              </div>

              {/* Upload Button */}
              <label className="cursor-pointer bg-blue-600 hover:bg-blue-500 text-white font-medium px-4 py-2 rounded-xl text-sm transition inline-flex items-center gap-2 shadow-lg shadow-blue-600/20">
                {uploading ? (
                  <>
                    <span className="animate-spin text-base">⏳</span>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>+</span>
                    <span>Upload PDF</span>
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={uploadFile}
                  disabled={uploading}
                />
              </label>
            </div>

            {/* Document Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {files.length === 0 ? (
                <div className="col-span-3 border border-dashed border-slate-800 rounded-2xl p-8 text-center text-slate-500">
                  No documents uploaded yet. Upload a PDF to start!
                </div>
              ) : (
                files.map((file) => (
                  <div
                    key={file._id}
                    className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-blue-500/50 transition flex items-start gap-3 group"
                  >
                    <span className="text-2xl p-2 rounded-lg bg-slate-900 group-hover:scale-105 transition">
                      📄
                    </span>
                    <div className="overflow-hidden flex-1">
                      <p className="font-medium text-sm truncate text-slate-200">{file.title}</p>
                      <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
                        <span>●</span> Vector Indexed
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Section B: AI Assistant Query */}
          <section className="bg-slate-950/80 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <span>✨</span> Ask Your Documents
            </h3>

            {/* Query Input */}
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="e.g. What skills are required in the job description?"
                value={userq}
                onChange={(e) => setUserq(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && talktoAI()}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition text-slate-200 placeholder-slate-500"
              />
              <button
                onClick={talktoAI}
                disabled={loadingAi || !userq.trim()}
                className="bg-blue-600 hover:bg-blue-500 text-white font-medium px-6 py-3 rounded-xl text-sm transition disabled:opacity-50 shadow-lg shadow-blue-600/20"
              >
                {loadingAi ? "Thinking..." : "Send"}
              </button>
            </div>

            {/* AI Response Display */}
            {airesponse && (
              <div className="mt-4 p-5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-400 flex items-center gap-2">
                  <span>🤖</span> AI Answer
                </div>
                <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-200">
                  {airesponse}
                </div>

                {/* Sources Badges */}
                {sources.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2 items-center">
                    <span className="text-xs text-slate-500">Citations:</span>
                    {sources.map((src, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 text-slate-300 border border-slate-800 flex items-center gap-1.5"
                      >
                        <span>📄</span>
                        <span className="truncate max-w-[200px]">{src.filename}</span>
                        <span className="text-slate-500">#{src.chunk_index}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
