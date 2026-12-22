"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

const API_URL = "";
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
  Folder,
  Mic,
  MicOff,
  Copy,
  Check,
  Sun,
  Moon,
  Trash2,
} from "lucide-react";

interface SourceMeta {
  filename: string;
  chunk_index: number;
  file_url?: string;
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
  const [files, setFiles] = useState<{ _id: string; title: string; folder?: string; file_url?: string }[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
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
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const voiceBaseTextRef = useRef("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [user, setUser] = useState({ firstname: "Guest", lastname: "User", email: "" });

  const getUser = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/auth/me`, {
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
      const res = await axios.get(`${API_URL}/api/document`, {
        withCredentials: true,
      });
      setFiles(res.data.Documents || []);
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
    const savedTheme = localStorage.getItem("memora_theme");
    if (savedTheme === "light") setIsDark(false);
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

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    setUploadProgress(0);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files?.[0]);
  };

  const closeUploadModal = () => {
    if (uploading) return;
    setUploadModalOpen(false);
    setSelectedFile(null);
    setUploadProgress(0);
    setIsDragging(false);
  };

  const uploadFile = async () => {
    if (!selectedFile || uploading) return;
    setUploading(true);
    setUploadProgress(0);

    const formdata = new FormData();
    formdata.append("file", selectedFile);

    try {
      await axios.post(`${API_URL}/api/upload`, formdata, {
        withCredentials: true,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percent);
          }
        },
      });
      await fetchFiles();
      setUploadModalOpen(false);
      setSelectedFile(null);
      setUploadProgress(0);
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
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
        `${API_URL}/api/ask?question=${encodeURIComponent(question)}`,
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
        `${API_URL}/api/auth/logout`,
        {},
        { withCredentials: true }
      );
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.push("/auth/login");
    }
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 144)}px`;
    }
  }, [userq]);

  const toggleVoiceInput = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    type SpeechRecInstance = {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: (event: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      alert("Voice input is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    voiceBaseTextRef.current = userq.trim();
    recognitionRef.current = recognition;
    setIsListening(true);

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const base = voiceBaseTextRef.current;
      setUserq(base ? `${base} ${transcript}`.trim() : transcript.trim());
    };

    recognition.onerror = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };
    recognition.start();
  };

  const copyMessage = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const renderInlineMarkdown = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded bg-neutral-800 text-[#FF5B31] text-xs font-mono"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  const renderMarkdown = (content: string) => {
    const lines = content.split("\n");
    return (
      <div className="space-y-2 text-sm leading-relaxed text-neutral-200">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={i} className="h-1" />;

          if (trimmed.startsWith("### ")) {
            return (
              <h4 key={i} className="text-sm font-semibold text-white pt-2">
                {renderInlineMarkdown(trimmed.slice(4))}
              </h4>
            );
          }
          if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
            const text = trimmed.replace(/^#+\s+/, "");
            return (
              <h3 key={i} className="text-base font-bold text-white pt-2">
                {renderInlineMarkdown(text)}
              </h3>
            );
          }
          if (/^[\*\-]\s+/.test(trimmed)) {
            return (
              <div key={i} className="flex items-start gap-2.5 pl-1">
                <span className="text-[#FF5B31] mt-1.5 text-[10px]">●</span>
                <p className="flex-1">{renderInlineMarkdown(trimmed.replace(/^[\*\-]\s+/, ""))}</p>
              </div>
            );
          }
          if (/^\d+\.\s+/.test(trimmed)) {
            const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
            return (
              <div key={i} className="flex items-start gap-2.5 pl-1">
                <span className="text-[#FF5B31] font-semibold min-w-[18px]">
                  {match?.[1]}
                </span>
                <p className="flex-1">{renderInlineMarkdown(match?.[2] || trimmed)}</p>
              </div>
            );
          }
          return <p key={i}>{renderInlineMarkdown(trimmed)}</p>;
        })}
      </div>
    );
  };

  const filteredFiles = files.filter((file) => {
    const matchesSearch = file.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFolder = selectedFolder
      ? (file.folder || "General") === selectedFolder
      : true;
    return matchesSearch && matchesFolder;
  });

  const folders = Array.from(new Set(files.map((f) => f.folder || "General")));

  const initials =
    `${user.firstname?.[0] || "G"}${user.lastname?.[0] || "U"}`.toUpperCase();

  const handleDeleteFile = async (e: React.MouseEvent, fileId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (deletingId) return;
    setDeletingId(fileId);

    try {
      await axios.delete(`${API_URL}/api/document/${fileId}`, {
        withCredentials: true,
      });
      await fetchFiles();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/auth/login");
        return;
      }
      console.error("Delete error:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem("memora_theme", next ? "dark" : "light");
      return next;
    });
  };

  return (
    <div
      className={`flex h-screen font-sans p-3 gap-3 overflow-hidden transition-colors duration-200 ${
        isDark ? "bg-[#070708] text-neutral-100" : "bg-neutral-100 text-neutral-900"
      }`}
    >
      {/* 1. FLOATING ROUNDED COLLAPSIBLE SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col justify-between rounded-2xl border py-5 transition-all duration-300 ${
          isDark
            ? "bg-[#101012] border-neutral-800/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.8)]"
            : "bg-white border-neutral-200 shadow-sm"
        } ${sidebarCollapsed ? "w-20 px-3 items-center" : "w-64 px-5"}`}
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
                <span className={`text-lg font-bold tracking-tight ${isDark ? "text-white" : "text-neutral-900"}`}>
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
                  ? isDark
                    ? "bg-neutral-800/80 text-white border border-neutral-700/60 shadow-inner"
                    : "bg-neutral-100 text-neutral-900 border border-neutral-200"
                  : isDark
                  ? "text-neutral-400 hover:text-white hover:bg-neutral-900"
                  : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
              }`}
            >
              <HomeIcon className={`w-4 h-4 shrink-0 ${isDark ? "text-white" : "text-neutral-800"}`} />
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
                  ? isDark
                    ? "bg-neutral-800/80 text-white border border-neutral-700/60 shadow-inner"
                    : "bg-neutral-100 text-neutral-900 border border-neutral-200"
                  : isDark
                  ? "text-neutral-400 hover:text-white hover:bg-neutral-900"
                  : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
              }`}
            >
              <Bot className={`w-4 h-4 shrink-0 ${isDark ? "text-white" : "text-neutral-800"}`} />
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
        <header
          className={`h-16 shrink-0 rounded-2xl border px-6 flex items-center justify-between gap-4 transition-colors ${
            isDark
              ? "bg-[#101012] border-neutral-800/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
              : "bg-white border-neutral-200 shadow-sm"
          }`}
        >
          <div className="hidden sm:flex items-center gap-2 text-sm">
            <span className="text-neutral-500">Workspace</span>
            <span className="text-neutral-700">/</span>
            <button
              onClick={() => {
                setActiveTab("home");
                setSelectedFolder(null);
              }}
              className={`font-medium hover:text-[#FF5B31] transition cursor-pointer ${
                isDark ? "text-neutral-200" : "text-neutral-800"
              }`}
            >
              {activeTab === "home" ? "Home" : "Memo"}
            </button>
            {activeTab === "home" && selectedFolder && (
              <>
                <span className="text-neutral-600">&gt;</span>
                <span className="font-medium text-[#FF5B31]">{selectedFolder}</span>
              </>
            )}
          </div>

          {/* Center Search Bar */}
          <div className="relative flex-1 max-w-md mx-auto">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search your files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full border focus:border-[#FF5B31]/60 focus:outline-none rounded-xl pl-10 pr-4 py-2 text-sm transition ${
                isDark
                  ? "bg-[#17171a] border-neutral-800 text-neutral-200 placeholder-neutral-500"
                  : "bg-neutral-100 border-neutral-200 text-neutral-800 placeholder-neutral-400"
              }`}
            />
          </div>

          {/* Theme Toggle + User Profile */}
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className={`relative w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer flex items-center ${
                isDark
                  ? "bg-neutral-800 border border-neutral-700"
                  : "bg-neutral-200 border border-neutral-300"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform duration-200 ${
                  isDark
                    ? "translate-x-0 bg-neutral-950 text-amber-400"
                    : "translate-x-6 bg-white text-[#FF5B31] shadow-sm"
                }`}
              >
                {isDark ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              </span>
            </button>

            <div className="hidden sm:block text-right">
              <p className={`text-xs font-medium ${isDark ? "text-neutral-200" : "text-neutral-800"}`}>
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
            <main
              className={`flex-1 rounded-2xl border p-6 overflow-y-auto space-y-5 transition-colors ${
                isDark
                  ? "bg-[#101012] border-neutral-800/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
                  : "bg-white border-neutral-200 shadow-sm"
              }`}
            >
              {/* Top Slim Light-Bordered Summary & Upload Bar */}
              <div
                className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between gap-4 ${
                  isDark ? "border-neutral-800/80" : "border-neutral-200 bg-neutral-50/70"
                }`}
              >
                <span className={`text-sm font-medium ${isDark ? "text-neutral-300" : "text-neutral-700"}`}>
                  {files.length} {files.length === 1 ? "File" : "Files"} Added
                </span>

                <button
                  onClick={() => setUploadModalOpen(true)}
                  className="cursor-pointer bg-[#FF5B31] hover:bg-[#e84e27] text-white font-medium px-4 py-2 rounded-xl text-xs transition inline-flex items-center gap-2 shadow-lg shadow-[#FF5B31]/25"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload File</span>
                </button>
              </div>

              {/* Folders Grid (when no folder is selected and not searching) OR Files Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {files.length === 0 ? (
                  <div className="sm:col-span-2 border border-dashed border-neutral-800 rounded-2xl p-10 text-center text-neutral-500 text-sm">
                    No files uploaded yet. Click &apos;Upload File&apos; to add a PDF.
                  </div>
                ) : !selectedFolder && !searchQuery ? (
                  folders.map((folderName) => {
                    const count = files.filter(
                      (f) => (f.folder || "General") === folderName
                    ).length;
                    return (
                      <button
                        key={folderName}
                        onClick={() => setSelectedFolder(folderName)}
                        className={`p-4 rounded-2xl border hover:border-[#FF5B31]/50 transition-all flex items-center justify-between gap-3.5 hover:-translate-y-0.5 group cursor-pointer text-left ${
                          isDark
                            ? "bg-gradient-to-b from-[#18181b] to-[#121214] border-neutral-800/90 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_10px_24px_-6px_rgba(0,0,0,0.7)]"
                            : "bg-neutral-50 border-neutral-200 shadow-sm hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`p-2.5 rounded-xl border text-[#FF5B31] group-hover:scale-105 transition shrink-0 ${
                              isDark ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200"
                            }`}
                          >
                            <Folder className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className={`font-medium text-sm truncate ${isDark ? "text-neutral-100" : "text-neutral-800"}`}>
                              {folderName}
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {count} {count === 1 ? "file" : "files"}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : filteredFiles.length === 0 ? (
                  <div className="sm:col-span-2 border border-dashed border-neutral-800 rounded-2xl p-10 text-center text-neutral-500 text-sm">
                    No files match your search.
                  </div>
                ) : (
                  filteredFiles.map((file) => (
                    <a
                      key={file._id}
                      href={file.file_url || "#"}
                      target={file.file_url ? "_blank" : undefined}
                      rel="noopener noreferrer"
                      className={`p-4 rounded-2xl border hover:border-[#FF5B31]/50 transition-all flex items-center justify-between gap-3.5 hover:-translate-y-0.5 group cursor-pointer ${
                        isDark
                          ? "bg-gradient-to-b from-[#18181b] to-[#121214] border-neutral-800/90 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_10px_24px_-6px_rgba(0,0,0,0.7)]"
                          : "bg-neutral-50 border-neutral-200 shadow-sm hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`p-2.5 rounded-xl border text-[#FF5B31] group-hover:scale-105 transition shrink-0 ${
                            isDark ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200"
                          }`}
                        >
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className={`font-medium text-sm truncate ${isDark ? "text-neutral-100" : "text-neutral-800"}`}>
                          {file.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteFile(e, file._id)}
                        disabled={deletingId === file._id}
                        title="Delete file"
                        className="p-2 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </a>
                  ))
                )}
              </div>
            </main>
          )}

          {/* RIGHT SIDE (OR FULL WIDTH WHEN MEMO TAB SELECTED): MEMO CHATBOT */}
          <section
            className={`rounded-2xl border flex flex-col overflow-hidden origin-bottom-right transition-all duration-300 ease-out ${
              isDark
                ? "bg-[#101012] border-neutral-800/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.8)]"
                : "bg-white border-neutral-200 shadow-sm"
            } ${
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
                  messages.map((msg, idx) =>
                    msg.role === "user" ? (
                      <div key={idx} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#222226] border border-neutral-700/70 px-4 py-2.5 text-sm leading-relaxed text-neutral-100">
                          {msg.content}
                        </div>
                      </div>
                    ) : (
                      <div key={idx} className="flex items-start gap-3 group">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#AC4BC1] to-[#FF5B31] flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-2.5">
                          {renderMarkdown(msg.content)}

                          {/* Inline Image Previews for Cited Images */}
                          {msg.sources &&
                            (() => {
                              const imageSources = Array.from(
                                new Map(
                                  msg.sources
                                    .filter((s) =>
                                      /\.(png|jpe?g|webp|gif)$/i.test(s.filename)
                                    )
                                    .map((s) => {
                                      const url =
                                        s.file_url ||
                                        files.find((f) => f.title === s.filename)?.file_url;
                                      return [s.filename, { filename: s.filename, url }];
                                    })
                                    .filter(([, v]) => Boolean(v.url))
                                ).values()
                              );
                              if (imageSources.length === 0) return null;
                              return (
                                <div className="flex flex-wrap gap-2 pt-1">
                                  {imageSources.map((img) => (
                                    <a
                                      key={img.filename}
                                      href={img.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block rounded-xl overflow-hidden border border-neutral-700/80 hover:border-[#FF5B31] transition group/img"
                                    >
                                      <img
                                        src={img.url}
                                        alt={img.filename}
                                        className="w-36 h-24 object-cover group-hover/img:scale-105 transition"
                                      />
                                    </a>
                                  ))}
                                </div>
                              );
                            })()}

                          <div className="flex items-center justify-between gap-2 pt-1">
                            {msg.sources && msg.sources.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {msg.sources.map((src, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="text-[11px] px-2 py-0.5 rounded-lg bg-neutral-900 text-neutral-400 border border-neutral-800 flex items-center gap-1"
                                  >
                                    <FileText className="w-3 h-3 text-[#FF5B31]" />
                                    <span className="truncate max-w-[120px]">
                                      {src.filename}
                                    </span>
                                    <span className="text-neutral-600">#{src.chunk_index}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <div />
                            )}

                            <button
                              onClick={() => copyMessage(msg.content, idx)}
                              title="Copy response"
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-white hover:bg-neutral-800 transition cursor-pointer shrink-0"
                            >
                              {copiedIdx === idx ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )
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
            <div className={`p-4 border-t ${isDark ? "border-neutral-800/80 bg-[#0d0d0f]" : "border-neutral-200 bg-neutral-50"}`}>
              <div
                className={`flex items-end gap-2 border focus-within:border-[#FF5B31]/60 rounded-xl p-1.5 transition ${
                  isDark ? "bg-[#17171a] border-neutral-800" : "bg-white border-neutral-200"
                }`}
              >
                <textarea
                  ref={textareaRef}
                  rows={1}
                  placeholder="Ask Memo..."
                  value={userq}
                  onChange={(e) => setUserq(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      talktoAI();
                    }
                  }}
                  className={`flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none resize-none max-h-36 overflow-y-auto leading-relaxed ${
                    isDark ? "text-neutral-200 placeholder-neutral-500" : "text-neutral-800 placeholder-neutral-400"
                  }`}
                />
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title={isListening ? "Stop listening" : "Speak to Memo"}
                  className={`p-2.5 rounded-lg transition cursor-pointer ${
                    isListening
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-800"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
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

      {/* UPLOAD FILE MODAL */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#101012] border border-neutral-800/90 p-6 space-y-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_24px_60px_-12px_rgba(0,0,0,0.9)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Upload File</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  AI will auto-organize your PDF into a smart folder
                </p>
              </div>
              <button
                onClick={closeUploadModal}
                disabled={uploading}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dashed Dropzone */}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
                isDragging
                  ? "border-[#FF5B31] bg-[#FF5B31]/10"
                  : "border-neutral-700 hover:border-[#FF5B31]/60 bg-[#17171a]/70"
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-[#FF5B31] shadow-inner">
                <Upload className="w-6 h-6" />
              </div>

              {selectedFile ? (
                <div className="space-y-1 max-w-full">
                  <p className="text-sm font-medium text-white truncate max-w-[280px]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-neutral-400">
                    {(selectedFile.size / 1024).toFixed(1)} KB • Ready to upload
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-neutral-200">
                    Drop or click to upload file
                  </p>
                  <p className="text-xs text-neutral-500">
                    Supports PDF, text, images, audio &amp; MP4
                  </p>
                </div>
              )}

              <input
                type="file"
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
            </label>

            {/* Progress Bar */}
            {uploading && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">
                    {uploadProgress < 100
                      ? "Uploading file..."
                      : "Indexing & organizing with AI..."}
                  </span>
                  <span className="text-[#FF5B31] font-medium">{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#AC4BC1] to-[#FF5B31] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                onClick={closeUploadModal}
                disabled={uploading}
                className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={uploadFile}
                disabled={!selectedFile || uploading}
                className="px-5 py-2 rounded-xl text-xs font-medium bg-[#FF5B31] hover:bg-[#e84e27] text-white transition cursor-pointer disabled:opacity-40 shadow-lg shadow-[#FF5B31]/25"
              >
                {uploading ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
