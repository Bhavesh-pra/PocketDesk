import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import API from "../services/api";
import {
  CheckSquare,
  FileText,
  Home,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Trash2,
  Video,
  X,
} from "lucide-react";

interface Conversation {
  sessionId: string;
  title?: string;
}

const workspaceLinks = [
  { path: "/home", label: "Home", Icon: Home },
  { path: "/pdfs", label: "PDFs", Icon: FileText },
  { path: "/images", label: "Images", Icon: ImageIcon },
  { path: "/videos", label: "Videos", Icon: Video },
  { path: "/todo", label: "To-Do", Icon: CheckSquare },
];

export function Sidebar({ onCloseMobile }: { onCloseMobile?: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const deleteChat = async (sessionId: string) => {
    try {
      await API.delete(`/chat/${sessionId}`);
      setConversations((prev) => prev.filter((chat) => chat.sessionId !== sessionId));
    } catch {
      console.log("Delete failed");
    }
  };

  const createNewChat = () => {
    const newSessionId = crypto.randomUUID();
    navigate(`/chat/${newSessionId}`);
    if (onCloseMobile) onCloseMobile();
  };

  useEffect(() => {
    const loadChats = async () => {
      try {
        const res = await API.get("/chat/list");
        setConversations(res.data);
      } catch {
        console.log("Chat list load failed");
      }
    };
    loadChats();
  }, [location.pathname]);

  return (
    <aside className="w-64 bg-[#EFECE4] border-r border-[#E4E1D8] flex flex-col h-full shadow-paper-lg md:shadow-none">
      {/* Mobile close header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#E4E1D8]">
        <span className="font-semibold text-sm text-[#141824]">Desk Menu</span>
        <button
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="p-1.5 text-[#5A6275] hover:text-[#141824] rounded-lg hover:bg-white/70 transition"
        >
          <X size={18} />
        </button>
      </div>

      {/* Primary New Chat CTA */}
      <div className="p-3.5">
        <button
          onClick={createNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold text-sm py-2.5 px-3 transition-colors shadow-sm"
        >
          <Plus size={16} strokeWidth={2.4} />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-6">
        {/* Workspace Navigation */}
        <nav aria-label="Workspace" className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-medium text-[#5A6275] tracking-wide">
            Workspace
          </p>
          {workspaceLinks.map(({ path, label, Icon }) => {
            const active =
              location.pathname === path ||
              (path === "/images" && location.pathname.startsWith("/images/"));
            return (
              <button
                key={path}
                onClick={() => {
                  navigate(path);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                  active
                    ? "text-[#141824] font-semibold"
                    : "text-[#5A6275] hover:text-[#141824] hover:bg-white/50"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-white border border-[#E4E1D8] shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  size={16}
                  className={`relative z-10 ${active ? "text-[#2347D9]" : "text-[#5A6275]"}`}
                />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Recent Chats */}
        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#5A6275] tracking-wide">
            Recent chats
          </p>
          {conversations.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-[#5A6275]">No chats yet</p>
          ) : (
            <div className="space-y-1">
              {conversations.map((chat) => {
                const isActive = location.pathname === `/chat/${chat.sessionId}`;
                return (
                  <div
                    key={chat.sessionId}
                    className={`group flex items-center justify-between rounded-xl px-2.5 py-1.5 text-sm transition-colors ${
                      isActive
                        ? "bg-white text-[#141824] font-medium border border-[#E4E1D8] shadow-sm"
                        : "text-[#5A6275] hover:bg-white/60 hover:text-[#141824]"
                    }`}
                  >
                    <button
                      onClick={() => {
                        navigate(`/chat/${chat.sessionId}`);
                        if (onCloseMobile) onCloseMobile();
                      }}
                      className="flex items-center gap-2 truncate text-left flex-1 py-0.5"
                    >
                      <MessageSquare
                        size={14}
                        className={`shrink-0 ${isActive ? "text-[#2347D9]" : "text-[#5A6275]"}`}
                      />
                      <span className="truncate">{chat.title || "New Chat"}</span>
                    </button>

                    {confirmingDelete === chat.sessionId ? (
                      <div className="flex items-center gap-1 ml-1.5 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteChat(chat.sessionId);
                            setConfirmingDelete(null);
                          }}
                          className="px-1.5 py-0.5 text-[10px] bg-[#E85D3F] hover:bg-[#D14B2E] text-white rounded font-semibold transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmingDelete(null);
                          }}
                          aria-label="Cancel delete"
                          className="p-1 hover:bg-[#EFECE4] text-[#5A6275] rounded transition-colors"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmingDelete(chat.sessionId);
                        }}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#5A6275] hover:text-[#E85D3F] p-1 rounded-md hover:bg-[#EFECE4] transition-all shrink-0"
                        title="Delete chat"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
