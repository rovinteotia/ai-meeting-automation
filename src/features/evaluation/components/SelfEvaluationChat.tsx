"use client";

import { useRef, useState, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { Bot, Send, History } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { getEvaluationPrompts } from "@/app/actions/getPrompts";
import { ChatMessageList } from "./ChatMessageList";
import { ChatHistorySidebar } from "./ChatHistorySidebar";
import type { AnalysisResult, ChatSession, ChatMessage } from "@/types/chat";

interface SelfEvaluationChatProps {
  userEmail: string; // Pass from parent — no auth logic inside this component
  onAnalysisComplete?: (data: AnalysisResult) => void;
  onAnalysisStart?: () => void;
  onAnalysisEnd?: () => void;
}

export function SelfEvaluationChat({
  userEmail,
  onAnalysisComplete,
  onAnalysisStart,
  onAnalysisEnd,
}: SelfEvaluationChatProps) {
  const [sessionId, setSessionId] = useState<string>(() => `session-${Math.random().toString(36).substring(2, 9)}`);
  const [analysisTriggered, setAnalysisTriggered] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyLogs, setHistoryLogs] = useState<ChatSession[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const { messages, input, handleInputChange, handleSubmit, isLoading, error, setMessages } =
    useChat({
      api: "/api/chat",
      streamProtocol: "text",
      body: {
        sessionId,
        userEmail,
      },
      fetch: async (url, init) => {
        if (!init?.body) return fetch(url, init);
        try {
          const parsed = JSON.parse(init.body as string);
          if (parsed.messages && Array.isArray(parsed.messages)) {
            parsed.messages = parsed.messages.map((m: { role: string; content: unknown; attachments?: unknown }) => {
              const { attachments: _a, ...rest } = m;
              if (typeof rest.content === "string") return rest;
              if (Array.isArray(rest.content)) {
                return {
                  ...rest,
                  content: rest.content
                    .filter((p: { type: string; text?: string }) => p.type === "text" && p.text)
                    .map((p: { type: string; text: string }) => p.text)
                    .join("\n"),
                };
              }
              return rest;
            });
          }
          init.body = JSON.stringify(parsed);
        } catch {
          // not JSON, pass through
        }
        return fetch(url, init);
      },
    });

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        e.preventDefault();
        return;
      }
    }
  };

  // Load welcome message on first mount
  const loadInitialPrompt = () => {
    getEvaluationPrompts().then((prompts) => {
      setMessages([{ id: "welcome-msg", role: "assistant", content: prompts.initial_message }]);
    });
  };

  useEffect(() => {
    if (messages.length === 0) loadInitialPrompt();

    if (userEmail) {
      fetch(`/api/chat/history?email=${encodeURIComponent(userEmail)}`)
        .then((res) => res.json())
        .then((data: { logs: ChatSession[] }) => {
          if (data.logs) {
            setHistoryLogs(data.logs);
            const latestAnalyzed = data.logs.find(
              (log) => (log.strengths?.length ?? 0) > 0
            );
            if (latestAnalyzed) {
              onAnalysisComplete?.({
                strengths: latestAnalyzed.strengths!,
                weaknesses: latestAnalyzed.weaknesses!,
                skills: latestAnalyzed.skills || [],
              });
            }
          }
        })
        .catch((err) => console.error("Failed to load history:", err));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Detect chat completion and trigger analysis
  useEffect(() => {
    if (analysisTriggered || isLoading || messages.length === 0) return;

    const lastMessage = messages[messages.length - 1];
    const lastContent = lastMessage.content.toLowerCase().replace(/-/g, " ");
    
    const isComplete =
      lastMessage.role === "assistant" &&
      (lastContent.includes("thank you for completing this self evaluation") ||
       lastContent.includes("thanks for completing this self evaluation") ||
       lastContent.includes("thank you for completing the self evaluation"));

    if (!isComplete) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnalysisTriggered(true);
    onAnalysisStart?.();

    fetch("/api/chat/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, messages }),
    })
      .then(async (res) => {
        const text = await res.text();
        if (!text) {
          throw new Error("Empty response from server");
        }
        return JSON.parse(text) as AnalysisResult;
      })
      .then((data: AnalysisResult) => onAnalysisComplete?.(data))
      .catch((err) => console.error("Analysis failed:", err))
      .finally(() => onAnalysisEnd?.());
  }, [messages, isLoading, onAnalysisComplete, onAnalysisStart, onAnalysisEnd, sessionId, analysisTriggered]);

  const fetchHistory = async () => {
    if (!userEmail) return;
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`/api/chat/history?email=${encodeURIComponent(userEmail)}`);
      const data = await res.json() as { logs: ChatSession[] };
      if (data.logs) setHistoryLogs(data.logs);
    } catch (err) {
      console.error("Failed to load history:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const openHistory = () => {
    setIsHistoryOpen(true);
    fetchHistory();
  };

  const loadSession = (log: ChatSession) => {
    setSessionId(log.session_id);
    setMessages(log.messages.map((m, i) => ({ id: `msg-${i}`, ...m })));
    setIsHistoryOpen(false);
    if ((log.strengths?.length ?? 0) > 0) {
      onAnalysisComplete?.({ strengths: log.strengths!, weaknesses: log.weaknesses!, skills: log.skills || [] });
      setAnalysisTriggered(true);
    } else {
      setAnalysisTriggered(false);
    }
  };

  const startNewChat = () => {
    setSessionId(`session-${Math.random().toString(36).substring(2, 9)}`);
    setAnalysisTriggered(false);
    setMessages([]);
    loadInitialPrompt();
    setIsHistoryOpen(false);
  };

  return (
    <div className="w-full h-[550px] border rounded-xl flex flex-col overflow-hidden relative">
      <AnimatePresence>
        <ChatHistorySidebar
          isHistoryOpen={isHistoryOpen}
          setIsHistoryOpen={setIsHistoryOpen}
          isLoadingHistory={isLoadingHistory}
          historyLogs={historyLogs}
          activeSessionId={sessionId}
          startNewChat={startNewChat}
          loadSession={loadSession}
        />
      </AnimatePresence>

      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <h4 className="font-semibold text-sm">Self Evaluation Chatbot</h4>
        </div>
        <button onClick={openHistory} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors">
          <History className="w-4 h-4" /> History
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto thin-scrollbar p-4 space-y-6">
        <ChatMessageList messages={messages as (ChatMessage & { id: string })[]} isLoading={isLoading} error={error} />
      </div>

      {/* Input */}
      <div className="p-4 border-t">
        <form onSubmit={handleSubmit} className="relative flex items-center w-full">
          <input
            value={input ?? ""}
            onChange={handleInputChange}
            onPaste={handlePaste}
            placeholder={analysisTriggered ? "Session complete." : "Type your response..."}
            className="w-full border rounded-full pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            disabled={isLoading || analysisTriggered}
          />
          <button
            type="submit"
            disabled={isLoading || !(input ?? "").trim() || analysisTriggered}
            className="absolute right-2 p-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
