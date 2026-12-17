"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  Search,
  Upload,
  FileText,
  Sparkles,
  Send,
  LogOut,
  Home as HomeIcon,
  Bot,
  PanelLeftClose,
  PanelLeftOpen,
  History,
  Plus,
  X,
} from "lucide-react";

interface SourceMeta {
  filename: string;
  chunk_index: number;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: SourceMeta[];
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
}

export default function Home() {
  const router = useRouter();
  const [files, setFiles] = useState<{ _id: string; title: string }[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [userq, setUserq] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"home" | "memo">("home");
  const [memoOpen, setMemoOpen] = useState(true);
  const [user, setUser] = useState({ firstname: "Guest", lastname: "User", email: "" });

  const getUser = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/auth/me", {
        withCredentials: true,
      });
      if (res.data?.User) {
        setUser({
          firstname: res.data.User.firstname || "Guest",
          lastname: res.data.User.lastname || "User",
          email: res.data.User.email || "",
        });
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/auth/login");
        return;
      }
      console.error("Error fetching user:", err);
    }
  };

  const fetchFiles = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/document", {
        withCredentials: true,
      });
      setFiles(res.data.Notes || []);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/auth/login");
        return;
      }
      console.error("Error fetching documents:", err);
    }
  };

  useEffect(() => {
    getUser();
    fetchFiles();
    const saved = localStorage.getItem("memo_chat_history");
    if (saved) {
      try {
        setChatHistory(JSON.parse(saved));
      } catch {
        // ignore invalid stored history
      }
    }
  }, []);

  const saveSessionToHistory = (updatedMessages: ChatMessage[]) => {
    if (updatedMessages.length === 0) return;
    const firstUserMsg = updatedMessages.find((m) => m.role === "user")?.content || "New Chat";
    const session: ChatSession = {
      id: Date.now().toString(),
      title: firstUserMsg.slice(0, 40),
      messages: updatedMessages,
    };
    setChatHistory((prev) => {
      const next = [session, ...prev].slice(0, 20);
      localStorage.setItem("memo_chat_history", JSON.stringify(next));
      return next;
    });
  };

  const startNewChat = () => {
    if (messages.length > 0) {
      saveSessionToHistory(messages);
    }
    setMessages([]);
    setShowHistory(false);
  };

  const loadChatSession = (session: ChatSession) => {
    setMessages(session.messages);
    setShowHistory(false);
  };

  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.[0]) return;
    setUploading(true);

    const formdata = new FormData();
    formdata.append("file", event.target.files[0]);

    try {
      await axios.post("http://localhost:8000/api/upload/", formdata, {
        withCredentials: true,
      });
      await fetchFiles();
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const talktoAI = async () => {
    if (!userq.trim() || loadingAi) return;
    const question = userq.trim();
    setUserq("");
    const userMsg: ChatMessage = { role: "user", content: question };
    setMessages((prev) => [...prev, userMsg]);
    setLoadingAi(true);

    try {
      const res = await axios.get(
        `http://localhost:8000/api/ask/?question=${encodeURIComponent(question)}`,
        { withCredentials: true }
      );
      const aiMsg: ChatMessage = {
        role: "assistant",
        content: res.data.answer,
        sources: res.data.sources || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/auth/login");
        return;
      }
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Error getting response from Memo. Please try again." },
      ]);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(
        "http://localhost:8000/api/auth/logout",
        {},
        { withCredentials: true }
      );
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.push("/auth/login");
    }
  };

  const filteredFiles = files.filter((file) =>
    file.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const initials =
    `${user.firstname?.[0] || "G"}${user.lastname?.[0] || "U"}`.toUpperCase();

  return (
    <div className="flex h-screen bg-[#070708] text-neutral-100 font-sans p-3 gap-3 overflow-hidden">
      {/* 1. FLOATING ROUNDED COLLAPSIBLE SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col justify-between rounded-2xl bg-[#101012] border border-neutral-800/80 py-5 transition-all duration-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.8)] ${
          sidebarCollapsed ? "w-20 px-3 items-center" : "w-64 px-5"
        }`}
      >
        <div className="space-y-8 w-full">
          {/* Brand Logo + Collapse Button */}
          <div
            className={`flex items-center ${
              sidebarCollapsed ? "justify-center flex-col gap-4" : "justify-between px-1"
            }`}
          >
            <div className="flex items-center gap-3">
              <img
                src="/Logo-memoraAI.png"
                alt="MemoraAI"
                className="w-8 h-8 object-contain shrink-0"
              />
              {!sidebarCollapsed && (
                <span className="text-lg font-bold tracking-tight text-white">
                  MemoraAI
                </span>
              )}
            </div>

            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-2 w-full">
            <button
              onClick={() => setActiveTab("home")}
              title="Home"
              className={`w-full rounded-xl text-sm font-medium flex items-center transition cursor-pointer ${
                sidebarCollapsed ? "justify-center p-3" : "px-3.5 py-2.5 gap-3"
              } ${
                activeTab === "home"
                  ? "bg-neutral-800/80 text-white border border-neutral-700/60 shadow-inner"
                  : "text-neutral-400 hover:text-white hover:bg-neutral-900"
              }`}
            >
              <HomeIcon className="w-4 h-4 text-white shrink-0" />
              {!sidebarCollapsed && <span>Home</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("memo");
                setMemoOpen(true);
              }}
              title="Memo AI"
              className={`w-full rounded-xl text-sm font-medium flex items-center transition cursor-pointer ${
                sidebarCollapsed ? "justify-center p-3" : "px-3.5 py-2.5 gap-3"
              } ${
                activeTab === "memo"
                  ? "bg-neutral-800/80 text-white border border-neutral-700/60 shadow-inner"
                  : "text-neutral-400 hover:text-white hover:bg-neutral-900"
              }`}
            >
              <Bot className="w-4 h-4 text-white shrink-0" />
              {!sidebarCollapsed && <span>Memo</span>}
            </button>
          </nav>
        </div>

        {/* Bottom Logout */}
        <div className="border-t border-neutral-800/80 pt-4 w-full">
          <button
            onClick={handleLogout}
            title="Sign out"
            className={`w-full flex items-center rounded-xl text-xs font-medium text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer ${
              sidebarCollapsed ? "justify-center p-3" : "px-3.5 py-2.5 gap-2.5"
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE SHELL */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* TOP NAVBAR WITH CENTER SEARCH */}
        <header className="h-16 shrink-0 rounded-2xl bg-[#101012] border border-neutral-800/80 px-6 flex items-center justify-between gap-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <div className="hidden sm:flex items-center gap-2 text-sm">
            <span className="text-neutral-500">Workspace</span>
            <span className="text-neutral-700">/</span>
            <span className="font-medium text-neutral-200">
              {activeTab === "home" ? "Home" : "Memo"}
            </span>
          </div>

          {/* Center Search Bar */}
          <div className="relative flex-1 max-w-md mx-auto">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search your files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#17171a] border border-neutral-800 focus:border-[#FF5B31]/60 focus:outline-none rounded-xl pl-10 pr-4 py-2 text-sm text-neutral-200 placeholder-neutral-500 transition"
            />
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-medium text-neutral-200">
                {user.firstname} {user.lastname}
              </p>
              <p className="text-[11px] text-neutral-500 truncate max-w-[140px]">
                {user.email || "Authenticated"}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#AC4BC1] to-[#FF5B31] flex items-center justify-center font-bold text-xs text-white shadow-lg shadow-[#FF5B31]/20">
              {initials}
            </div>
          </div>
        </header>

        {/* CENTER CONTENT + RIGHT MEMO CHATBOT */}
        <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
          {/* CENTER: FILES VIEW (Hidden when AI 'Memo' tab is active) */}
          {activeTab === "home" && (
            <main className="flex-1 rounded-2xl bg-[#101012] border border-neutral-800/80 p-6 overflow-y-auto space-y-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
              {/* Top Slim Light-Bordered Summary & Upload Bar */}
              <div className="w-full px-4 py-3 rounded-xl border border-neutral-800/80 flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-neutral-300">
                  {files.length} {files.length === 1 ? "File" : "Files"} Added
                </span>

                <label className="cursor-pointer bg-[#FF5B31] hover:bg-[#e84e27] text-white font-medium px-4 py-2 rounded-xl text-xs transition inline-flex items-center gap-2 shadow-lg shadow-[#FF5B31]/25">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? "Uploading..." : "Upload File"}</span>
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={uploadFile}
                    disabled={uploading}
                  />
                </label>
              </div>

              {/* Files Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredFiles.length === 0 ? (
                  <div className="sm:col-span-2 border border-dashed border-neutral-800 rounded-2xl p-10 text-center text-neutral-500 text-sm">
                    {files.length === 0
                      ? "No files uploaded yet. Click 'Upload File' to add a PDF."
                      : "No files match your search."}
                  </div>
                ) : (
                  filteredFiles.map((file) => (
                    <div
                      key={file._id}
                      className="p-4 rounded-2xl bg-gradient-to-b from-[#18181b] to-[#121214] border border-neutral-800/90 hover:border-[#FF5B31]/50 transition-all flex items-center gap-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_10px_24px_-6px_rgba(0,0,0,0.7)] hover:-translate-y-0.5 group"
                    >
                      <div className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-[#FF5B31] group-hover:scale-105 transition shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="font-medium text-sm truncate text-neutral-100">
                        {file.title}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </main>
          )}

          {/* RIGHT SIDE (OR FULL WIDTH WHEN MEMO TAB SELECTED): MEMO CHATBOT */}
          <section
            className={`rounded-2xl bg-[#101012] border border-neutral-800/80 flex flex-col overflow-hidden shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.8)] origin-bottom-right transition-all duration-300 ease-out ${
              !memoOpen && activeTab !== "memo"
                ? "w-0 opacity-0 scale-0 pointer-events-none border-0"
                : activeTab === "memo"
                ? "flex-1 w-full opacity-100 scale-100"
                : "w-full lg:w-[400px] xl:w-[440px] shrink-0 opacity-100 scale-100"
            }`}
          >
            {/* Chatbot Header */}
            <div className="px-5 py-4 border-b border-neutral-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#AC4BC1] to-[#FF5B31] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Memo</h2>
                  <p className="text-[11px] text-neutral-500">
                    Ask anything from your files
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={startNewChat}
                  title="New chat"
                  className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  title="Chat history"
                  className={`p-2 rounded-lg transition cursor-pointer ${
                    showHistory
                      ? "bg-neutral-800 text-white"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-800/80"
                  }`}
                >
                  <History className="w-4 h-4" />
                </button>
                {activeTab === "home" && (
                  <button
                    onClick={() => setMemoOpen(false)}
                    title="Close Memo"
                    className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Body: Chat History Drawer OR Chat Messages */}
            {showHistory ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 px-2 pb-1">
                  Previous Chats
                </p>
                {chatHistory.length === 0 ? (
                  <p className="text-xs text-neutral-500 px-2 py-6 text-center">
                    No previous chats yet. Start a conversation and click + to save it!
                  </p>
                ) : (
                  chatHistory.map((session) => (
                    <button
                      key={session.id}
                      onClick={() => loadChatSession(session)}
                      className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#17171a] hover:bg-neutral-800 border border-neutral-800/80 text-xs text-neutral-200 truncate transition cursor-pointer"
                    >
                      {session.title}
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-white">
                      <Bot className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-neutral-300">
                      Hi, I&apos;m Memo
                    </p>
                    <p className="text-xs text-neutral-500">
                      Ask me anything about your uploaded documents.
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col ${
                        msg.role === "user" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === "user"
                            ? "bg-[#FF5B31] text-white rounded-br-sm shadow-lg shadow-[#FF5B31]/20"
                            : "bg-[#17171a] border border-neutral-800 text-neutral-200 rounded-bl-sm shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
                        }`}
                      >
                        {msg.content}
                      </div>

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <span
                              key={sIdx}
                              className="text-[11px] px-2 py-0.5 rounded-lg bg-neutral-900 text-neutral-400 border border-neutral-800 flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3 text-[#FF5B31]" />
                              <span className="truncate max-w-[130px]">
                                {src.filename}
                              </span>
                              <span className="text-neutral-600">#{src.chunk_index}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {loadingAi && (
                  <div className="flex items-start">
                    <div className="rounded-2xl rounded-bl-sm bg-[#17171a] border border-neutral-800 px-4 py-3 text-xs text-neutral-400 animate-pulse">
                      Memo is thinking...
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Chat Input */}
            <div className="p-4 border-t border-neutral-800/80 bg-[#0d0d0f]">
              <div className="flex items-center gap-2 bg-[#17171a] border border-neutral-800 focus-within:border-[#FF5B31]/60 rounded-xl p-1.5 transition">
                <input
                  type="text"
                  placeholder="Ask Memo..."
                  value={userq}
                  onChange={(e) => setUserq(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && talktoAI()}
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-neutral-200 placeholder-neutral-500 focus:outline-none"
                />
                <button
                  onClick={talktoAI}
                  disabled={loadingAi || !userq.trim()}
                  className="p-2.5 rounded-lg bg-[#FF5B31] hover:bg-[#e84e27] text-white transition disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* FLOATING 3D GLOWING AI ORB (When Memo is closed) */}
      {!memoOpen && activeTab === "home" && (
        <button
          onClick={() => setMemoOpen(true)}
          title="Open Memo AI"
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-[#AC4BC1] via-[#FF5B31] to-[#ff8566] p-3 flex items-center justify-center cursor-pointer transition-all duration-300 hover:scale-110 active:scale-95 shadow-[0_0_28px_rgba(255,91,49,0.6),0_0_50px_rgba(172,75,193,0.4),inset_0_2px_6px_rgba(255,255,255,0.45)] animate-pulse"
        >
          <img
            src="/Logo-memoraAI.png"
            alt="Open Memo AI"
            className="w-7 h-7 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
          />
        </button>
      )}
    </div>
  );
}
