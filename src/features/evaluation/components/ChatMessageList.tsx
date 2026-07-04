"use client";

import { motion, AnimatePresence } from "framer-motion";
import { User, Bot, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatMessage } from "@/types/chat";

interface ChatMessageListProps {
  messages: (ChatMessage & { id: string })[];
  isLoading: boolean;
  error?: Error;
}

export function ChatMessageList({ messages, isLoading, error }: ChatMessageListProps) {
  return (
    <AnimatePresence>
      {messages.map((message) => (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
        >
          {message.role === "assistant" && (
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-primary" />
            </div>
          )}
          <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] text-sm ${
            message.role === "user"
              ? "bg-primary text-primary-foreground rounded-br-none"
              : "bg-muted rounded-bl-none border"
          }`}>
            {message.role === "assistant" ? (
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
              </div>
            ) : (
              message.content
            )}
          </div>
          {message.role === "user" && (
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-primary-foreground" />
            </div>
          )}
        </motion.div>
      ))}

      {isLoading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-muted border rounded-bl-none flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Typing...</span>
          </div>
        </motion.div>
      )}

      {error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm">
          <p className="font-semibold">Connection Error</p>
          <p>{error.message || "Failed to connect to AI provider."}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
