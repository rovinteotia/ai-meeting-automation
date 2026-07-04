"use client";

import { motion } from "framer-motion";
import { History, X, Plus, Loader2, MessageSquare } from "lucide-react";
import type { ChatSession } from "@/types/chat";

interface ChatHistorySidebarProps {
  isHistoryOpen: boolean;
  setIsHistoryOpen: (open: boolean) => void;
  isLoadingHistory: boolean;
  historyLogs: ChatSession[];
  sessionIdRef: React.MutableRefObject<string>;
  startNewChat: () => void;
  loadSession: (log: ChatSession) => void;
}

export function ChatHistorySidebar({
  isHistoryOpen,
  setIsHistoryOpen,
  isLoadingHistory,
  historyLogs,
  sessionIdRef,
  startNewChat,
  loadSession,
}: ChatHistorySidebarProps) {
  if (!isHistoryOpen) return null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/20 z-10"
        onClick={() => setIsHistoryOpen(false)}
      />
      <motion.div
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="absolute top-0 left-0 bottom-0 w-[300px] bg-background border-r z-20 flex flex-col shadow-xl"
      >
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2 text-sm">
            <History className="w-4 h-4 text-primary" />
            Past Chats
          </h3>
          <button
            onClick={() => setIsHistoryOpen(false)}
            className="p-1.5 rounded-full hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-3 border-b">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto p-2">
          {isLoadingHistory ? (
            <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading...</span>
            </div>
          ) : historyLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-center px-4">
              <MessageSquare className="w-8 h-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No past chats found</p>
            </div>
          ) : (
            historyLogs.map((log) => {
              const isActive = log.session_id === sessionIdRef.current;
              const firstUserMsg = log.messages.find((m) => m.role === "user");
              const preview = firstUserMsg?.content ?? "Evaluation session";
              const msgCount = log.messages.length;
              const date = new Date(log.updated_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              });

              return (
                <button
                  key={log.session_id}
                  onClick={() => loadSession(log)}
                  className={`w-full text-left p-3 rounded-lg mb-1 transition-all ${
                    isActive
                      ? "bg-primary/10 border border-primary/20"
                      : "hover:bg-muted"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <MessageSquare
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isActive ? "text-primary" : "text-muted-foreground"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate leading-tight">
                        {preview.slice(0, 40)}
                        {preview.length > 40 ? "..." : ""}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {date} · {msgCount} msgs
                      </p>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </motion.div>
    </>
  );
}
