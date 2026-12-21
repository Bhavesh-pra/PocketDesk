import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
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
    <aside className="w-60 bg-[#13151B] border-r border-white/[0.08] flex flex-col h-full shadow-2xl md:shadow-none">
      {/* Mobile close header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
        <span className="font-semibold text-sm text-[#F4F4F5]">Menu</span>
        <button
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="p-1.5 text-[#9CA3AF] hover:text-[#F4F4F5] rounded-lg hover:bg-[#1B1E26] transition"
        >
          <X size={18} />
        </button>
      </div>

      {/* Primary New Chat CTA */}
      <div className="p-3">
        <button
          onClick={createNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#E5A93C] hover:bg-[#F0BA52] text-[#0A0B0E] font-semibold text-sm py-2.5 px-3 transition-colors shadow-sm"
        >
          <Plus size={16} strokeWidth={2.4} />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-5">
        {/* Workspace Navigation */}
        <nav aria-label="Workspace" className="space-y-0.5">
          <p className="px-2.5 pb-1 text-[11px] font-medium text-[#6B7280] tracking-wide">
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
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? "bg-[#1B1E26] text-[#F4F4F5] font-medium border-l-2 border-[#E5A93C] rounded-l-none"
                    : "text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-[#1B1E26]/60"
                }`}
              >
                <Icon size={16} className={active ? "text-[#E5A93C]" : "text-[#6B7280]"} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Recent Chats */}
        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#6B7280] tracking-wide">
            Recent chats
          </p>
          {conversations.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-[#6B7280]">No chats yet</p>
          ) : (
            <div className="space-y-0.5">
              {conversations.map((chat) => {
                const isActive = location.pathname === `/chat/${chat.sessionId}`;
                return (
                  <div
                    key={chat.sessionId}
                    className={`group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                      isActive
                        ? "bg-[#1B1E26] text-[#F4F4F5]"
                        : "text-[#9CA3AF] hover:bg-[#1B1E26]/60 hover:text-[#F4F4F5]"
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
                        className={`shrink-0 ${isActive ? "text-[#2EC4B6]" : "text-[#6B7280]"}`}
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
                          className="px-1.5 py-0.5 text-[10px] bg-[#DC4C4C] hover:bg-[#EF4444] text-white rounded font-semibold transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmingDelete(null);
                          }}
                          aria-label="Cancel delete"
                          className="p-1 hover:bg-white/10 text-[#9CA3AF] rounded transition-colors"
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
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#6B7280] hover:text-[#DC4C4C] p-1 rounded-md hover:bg-white/5 transition-all shrink-0"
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
