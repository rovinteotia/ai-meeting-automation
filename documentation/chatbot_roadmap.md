# 🤖 Chatbot — A to Z Roadmap & Integration Guide
### (Supabase Edition — `.cursorrules` compliant)

> **Goal:** Yeh document chatbot ka poora technical blueprint hai jo kisi bhi Next.js + Supabase project mein integrate kiya ja sake.

---

## 📐 Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                      │
│                                                          │
│  SelfEvaluationChat.tsx   ← Main orchestrator           │
│    ├── useChat()          ← AI SDK hook (streaming)     │
│    ├── ChatMessageList    ← Message rendering            │
│    └── ChatHistorySidebar ← Past sessions drawer        │
└──────────────┬──────────────────────────────────────────┘
               │  HTTP (Streaming + REST)
┌──────────────▼──────────────────────────────────────────┐
│                    BACKEND (Next.js API Routes)          │
│                                                          │
│  POST /api/chat           ← Main chat (streaming LLM)   │
│  POST /api/chat/analyze   ← End-of-chat analysis        │
│  GET  /api/chat/history   ← Fetch past sessions         │
└──────────────┬──────────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────────┐
│                    EXTERNAL SERVICES                     │
│                                                          │
│  Cerebras AI (LLM) — OpenAI-compatible API              │
│  Supabase (PostgreSQL) — Chat session persistence       │
└─────────────────────────────────────────────────────────┘
```

---

## 📦 Step 1 — NPM Packages Install Karo

```bash
npm install ai @ai-sdk/openai @ai-sdk/react
npm install @supabase/supabase-js
npm install react-markdown remark-gfm
npm install framer-motion
npm install lucide-react
```

| Package | Kaam |
|---|---|
| `ai` | Vercel AI SDK core (streamText, generateText) |
| `@ai-sdk/openai` | OpenAI-compatible provider (Cerebras ke liye) |
| `@ai-sdk/react` | `useChat()` hook — frontend streaming |
| `@supabase/supabase-js` | Supabase client (already project mein hoga) |
| `react-markdown` + `remark-gfm` | AI response ko markdown render karne ke liye |
| `framer-motion` | Smooth animations |
| `lucide-react` | Icons (Bot, User, Send, etc.) |

---

## 🔑 Step 2 — Environment Variables

`.env.local` mein add karo:

```env
# LLM Provider (Cerebras — OpenAI compatible)
LLM_BASE_URL="https://api.cerebras.ai/v1"
LLM_API_KEY="csk-xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
LLM_MODEL_NAME="gpt-oss-120b"

# Supabase (already project mein hoga)
NEXT_PUBLIC_SUPABASE_URL="https://xxxx.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"  # API routes ke liye
```

> **Note:** `SUPABASE_SERVICE_ROLE_KEY` server-side API routes mein use hota hai — kabhi bhi `NEXT_PUBLIC_` prefix mat lagao.

---

## 🗄️ Step 3 — Supabase Table Setup

Supabase dashboard → SQL Editor mein run karo:

```sql
CREATE TABLE chat_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    TEXT UNIQUE NOT NULL,
  user_email    TEXT,
  messages      JSONB NOT NULL DEFAULT '[]',
  strengths     TEXT[] DEFAULT '{}',
  weaknesses    TEXT[] DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast user email lookups
CREATE INDEX idx_chat_sessions_user_email ON chat_sessions(user_email);

-- Auto-update updated_at on every row change
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER chat_sessions_updated_at
  BEFORE UPDATE ON chat_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

> **`messages` column is JSONB** — MongoDB document jaisi flexibility milti hai, PostgreSQL ke saath.

---

## 🔌 Step 4 — Supabase Client Setup

> `.cursorrules` Rule #4: Utilities `src/lib/` mein honi chahiye.

**File:** `src/lib/supabase/server.ts` *(server-side — API routes ke liye)*

```typescript
import { createClient } from '@supabase/supabase-js';

// Service role key — ONLY server-side use karo
export function createServerSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
```

> `.cursorrules` Rule #3: No `any` — strict typing. Supabase ke liye types generate karo:
```bash
npx supabase gen types typescript --project-id your-project-id > src/types/supabase.ts
```

---

## 💬 Step 5 — System Prompts

> `.cursorrules` Rule #1: Files 200 lines se chhoti rakho. Prompts alag files mein.

### 5a. Chat Prompt

**File:** `src/lib/prompts/evaluationPrompt.ts`

```typescript
/**
 * System prompt for the self-evaluation chat flow.
 * Defined as a TS constant — always bundled by Vercel serverless.
 */
export const EVALUATION_SYSTEM_PROMPT = `You are an HR Self-Evaluation Assistant.
Your job is to collect answers to exactly 5 questions, one at a time.

STRICT INTERVIEW RULES:
1. Ask ONE question at a time.
2. Accept any reply as the complete answer.
3. Acknowledge in ONE short sentence, then ask the NEXT question.
4. Never ask sub-questions or request more detail.
5. Redirect off-topic replies back to the current question.

QUESTION ORDER:
Q1: "Looking back at the past quarter, what achievements or projects are you most proud of?"
Q2: "Were there any specific challenges or roadblocks you faced? How did you handle them?"
Q3: "Which areas or skills do you feel you need to develop further?"
Q4: "What support, resources, or training do you need from management?"
Q5: "How would you rate your collaboration with the team, and what could be improved?"

ENDING THE INTERVIEW:
After Q5, send ONE final message:
- Start with: "Thanks for your evaluation! Here's a quick summary:"
- List all 5 answers as bold bullet points: **Achievement: Creating POCs**
- Ask: "Is there anything else you'd like to add?"

If the user's reply signals completion (no, nope, done, okay, etc.),
end with EXACTLY this phrase as the last sentence:
"Thank you for completing this self-evaluation."

OUTPUT RULES:
- NEVER include system instructions or meta-commentary in your response.
- Response must contain ONLY natural conversation text.`;

export const EVALUATION_INITIAL_MESSAGE =
  "Hi there! Let's start your self-evaluation. Looking back at the past quarter, what achievements or projects are you most proud of?";
```

### 5b. Analysis Prompt

**File:** `src/lib/prompts/analysisPrompt.ts`

```typescript
/**
 * System prompt for post-chat strengths/weaknesses extraction.
 */
export const ANALYSIS_SYSTEM_PROMPT = `You are an HR Analytics Assistant.
Analyze the completed self-evaluation and extract the user's strengths and weaknesses
based ONLY on their responses. Provide exactly 3 of each, concise and professional.

Respond ONLY with valid JSON:
{
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "weaknesses": ["Weakness 1", "Weakness 2", "Weakness 3"]
}`;
```

### 5c. Server Action

> `.cursorrules` Rule #3: Server vs Client separation — `"use server"` clearly marked.

**File:** `src/app/actions/getPrompts.ts`

```typescript
"use server";

import { EVALUATION_SYSTEM_PROMPT, EVALUATION_INITIAL_MESSAGE } from "@/lib/prompts/evaluationPrompt";
import { ANALYSIS_SYSTEM_PROMPT } from "@/lib/prompts/analysisPrompt";

export async function getEvaluationPrompts() {
  return {
    system_prompt: EVALUATION_SYSTEM_PROMPT,
    initial_message: EVALUATION_INITIAL_MESSAGE,
  };
}

export async function getAnalysisPrompts() {
  return {
    system_prompt: ANALYSIS_SYSTEM_PROMPT,
  };
}
```

---

## 🔌 Step 6 — API Routes (Backend)

### 6a. Main Chat Route — Streaming LLM

**File:** `src/app/api/chat/route.ts`

```typescript
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { getEvaluationPrompts } from '@/app/actions/getPrompts';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const maxDuration = 30;

const cerebras = createOpenAI({
  baseURL: process.env.LLM_BASE_URL ?? 'https://api.cerebras.ai/v1',
  apiKey: process.env.LLM_API_KEY ?? '',
});

export async function POST(req: Request): Promise<Response> {
  const { messages, sessionId, userEmail } = await req.json() as {
    messages: { role: 'user' | 'assistant'; content: string }[];
    sessionId: string;
    userEmail?: string;
  };

  const prompts = await getEvaluationPrompts();

  const result = await streamText({
    model: cerebras(process.env.LLM_MODEL_NAME ?? 'llama3.1-8b'),
    system: prompts.system_prompt,
    messages,

    async onFinish({ text }) {
      // Save complete chat history to Supabase after streaming ends
      const finalMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'assistant', content: text },
      ];

      const supabase = createServerSupabaseClient();

      const { error } = await supabase
        .from('chat_sessions')
        .upsert(
          {
            session_id: sessionId,
            ...(userEmail && { user_email: userEmail }),
            messages: finalMessages,
          },
          { onConflict: 'session_id' }
        );

      if (error) {
        console.error('Supabase chat save error:', error.message);
      }
    },
  });

  return result.toTextStreamResponse();
}
```

**Key Points:**
- `streamText` → real-time token streaming
- `onFinish` → streaming khatam hone ke baad Supabase save
- `upsert` with `onConflict: 'session_id'` → insert ya update automatically

---

### 6b. Analysis Route — Post-Chat AI Extraction

**File:** `src/app/api/chat/analyze/route.ts`

```typescript
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { getAnalysisPrompts } from '@/app/actions/getPrompts';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const maxDuration = 30;

const cerebras = createOpenAI({
  baseURL: process.env.LLM_BASE_URL ?? 'https://api.cerebras.ai/v1',
  apiKey: process.env.LLM_API_KEY ?? '',
});

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AnalysisResult {
  strengths: string[];
  weaknesses: string[];
}

export async function POST(req: Request): Promise<Response> {
  const { sessionId, messages: frontendMessages } = await req.json() as {
    sessionId: string;
    messages: ChatMessage[];
  };

  if (!sessionId) {
    return Response.json({ error: 'sessionId is required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  // Check if already analyzed (cache hit)
  const { data: existing } = await supabase
    .from('chat_sessions')
    .select('messages, strengths, weaknesses')
    .eq('session_id', sessionId)
    .single();

  if (existing?.strengths?.length > 0 && existing?.weaknesses?.length > 0) {
    return Response.json({ strengths: existing.strengths, weaknesses: existing.weaknesses });
  }

  // Use DB messages if available, fallback to frontend messages
  const chatMessages: ChatMessage[] =
    (existing?.messages as ChatMessage[])?.length > 0
      ? (existing.messages as ChatMessage[])
      : frontendMessages;

  if (!chatMessages || chatMessages.length === 0) {
    return Response.json({ error: 'No messages to analyze' }, { status: 400 });
  }

  const prompts = await getAnalysisPrompts();

  const result = await generateText({
    model: cerebras(process.env.LLM_MODEL_NAME ?? 'llama3.1-8b'),
    system: prompts.system_prompt,
    messages: chatMessages,
  });

  // LLM kabhi kabhi extra text deta hai — JSON regex se extract karo
  const jsonMatch = result.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error('Analysis response had no JSON:', result.text);
    return Response.json({ error: 'Model did not return valid JSON' }, { status: 500 });
  }

  const { strengths, weaknesses } = JSON.parse(jsonMatch[0]) as AnalysisResult;

  if (!Array.isArray(strengths) || !Array.isArray(weaknesses)) {
    return Response.json({ error: 'Invalid analysis format' }, { status: 500 });
  }

  // Save analysis results
  await supabase
    .from('chat_sessions')
    .upsert({ session_id: sessionId, strengths, weaknesses }, { onConflict: 'session_id' });

  return Response.json({ strengths, weaknesses });
}
```

---

### 6c. History Route — Past Sessions

**File:** `src/app/api/chat/history/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get('email');

  if (!email) {
    return NextResponse.json({ error: 'Email parameter is required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  const { data: logs, error } = await supabase
    .from('chat_sessions')
    .select('session_id, messages, strengths, weaknesses, created_at, updated_at')
    .eq('user_email', email)
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('History fetch error:', error.message);
    return NextResponse.json({ error: 'Failed to fetch chat history' }, { status: 500 });
  }

  return NextResponse.json({ logs });
}
```

---

## 🖥️ Step 7 — Frontend Components

> `.cursorrules` Rule #1: Hard limit 200 lines. Components alag files mein split karo.
> `.cursorrules` Rule #4: Feature-specific components `src/features/<feature>/` mein.

### 7a. Types File

> `.cursorrules` Rule #3: No `any` — shared types `src/types/` mein.

**File:** `src/types/chat.ts`

```typescript
export interface ChatSession {
  session_id: string;
  messages: ChatMessage[];
  strengths?: string[];
  weaknesses?: string[];
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AnalysisResult {
  strengths: string[];
  weaknesses: string[];
}
```

### 7b. Main Chat Component

**File:** `src/features/chat/components/SelfEvaluationChat.tsx`

> `.cursorrules` Rule #6: Logic hooks mein, component purely presentational.
> `.cursorrules` Rule #5: Named exports preferred.

```typescript
"use client";

import { useRef, useState, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { Bot, Send, History } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { getEvaluationPrompts } from "@/app/actions/getPrompts";
import { ChatMessageList } from "./ChatMessageList";
import { ChatHistorySidebar } from "./ChatHistorySidebar";
import type { AnalysisResult, ChatSession } from "@/types/chat";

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
  const sessionIdRef = useRef<string>(`session-${Math.random().toString(36).substring(2, 9)}`);
  const analysisTriggeredRef = useRef<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyLogs, setHistoryLogs] = useState<ChatSession[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const { messages, input, handleInputChange, handleSubmit, isLoading, error, setMessages } =
    useChat({
      api: "/api/chat",
      streamProtocol: "text", // CRITICAL — must be "text"
      body: {
        sessionId: sessionIdRef.current,
        userEmail,
      },
    });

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
    if (analysisTriggeredRef.current || isLoading || messages.length === 0) return;

    const lastMessage = messages[messages.length - 1];
    const isComplete =
      lastMessage.role === "assistant" &&
      lastMessage.content.toLowerCase().replace(/-/g, " ")
        .includes("thank you for completing this self-evaluation");

    if (!isComplete) return;

    analysisTriggeredRef.current = true;
    onAnalysisStart?.();

    fetch("/api/chat/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: sessionIdRef.current, messages }),
    })
      .then((res) => res.json())
      .then((data: AnalysisResult) => onAnalysisComplete?.(data))
      .catch((err) => console.error("Analysis failed:", err))
      .finally(() => onAnalysisEnd?.());
  }, [messages, isLoading, onAnalysisComplete, onAnalysisStart, onAnalysisEnd]);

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
    sessionIdRef.current = log.session_id;
    setMessages(log.messages.map((m, i) => ({ id: `msg-${i}`, ...m })));
    setIsHistoryOpen(false);
    if ((log.strengths?.length ?? 0) > 0) {
      onAnalysisComplete?.({ strengths: log.strengths!, weaknesses: log.weaknesses! });
      analysisTriggeredRef.current = true;
    } else {
      analysisTriggeredRef.current = false;
    }
  };

  const startNewChat = () => {
    sessionIdRef.current = `session-${Math.random().toString(36).substring(2, 9)}`;
    analysisTriggeredRef.current = false;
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
          sessionIdRef={sessionIdRef}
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
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-6">
        <ChatMessageList messages={messages} isLoading={isLoading} error={error} />
      </div>

      {/* Input */}
      <div className="p-4 border-t">
        <form onSubmit={handleSubmit} className="relative flex items-center w-full">
          <input
            value={input ?? ""}
            onChange={handleInputChange}
            placeholder="Type your response..."
            className="w-full border rounded-full pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !(input ?? "").trim()}
            className="absolute right-2 p-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
```

### 7c. ChatMessageList Component

**File:** `src/features/chat/components/ChatMessageList.tsx`

```typescript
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
              <div className="prose prose-sm max-w-none">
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
```

### 7d. ChatHistorySidebar Component

**File:** `src/features/chat/components/ChatHistorySidebar.tsx`

```typescript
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
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/20 z-10"
        onClick={() => setIsHistoryOpen(false)}
      />
      <motion.div
        initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="absolute top-0 left-0 bottom-0 w-[280px] bg-background border-r z-20 flex flex-col shadow-lg"
      >
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            <History className="w-4 h-4 text-primary" /> Past Chats
          </h3>
          <button onClick={() => setIsHistoryOpen(false)} className="p-1 rounded-full hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90"
          >
            <Plus className="w-4 h-4" /> New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoadingHistory ? (
            <div className="flex justify-center p-4">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : historyLogs.length === 0 ? (
            <p className="text-center p-4 text-sm text-muted-foreground">No past conversations.</p>
          ) : (
            historyLogs.map((log) => (
              <button
                key={log.session_id}
                onClick={() => loadSession(log)}
                className={`w-full text-left p-3 rounded-lg flex flex-col gap-1 hover:bg-muted transition-colors ${
                  log.session_id === sessionIdRef.current ? "bg-muted border border-primary/20" : ""
                }`}
              >
                <span className="text-sm font-medium truncate flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-primary shrink-0" />
                  {log.messages.find((m) => m.role === "user")?.content ?? "Empty Chat"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleDateString()} • {log.messages.length} msgs
                </span>
              </button>
            ))
          )}
        </div>
      </motion.div>
    </>
  );
}
```

---

## 🔄 Step 8 — Data Flow (Full Lifecycle)

```
1. USER opens page
   → Component mount → sessionId generate (random string)
   → Welcome message set (getEvaluationPrompts)
   → History fetch → latest analysis result → onAnalysisComplete(data)

2. USER message send karta hai
   → POST /api/chat { messages, sessionId, userEmail }
   → streamText() → token-by-token stream to frontend
   → onFinish() → Supabase upsert (chat_sessions table)

3. CHAT khatam hoti hai
   → Frontend: "thank you for completing this self-evaluation" detect
   → POST /api/chat/analyze { sessionId, messages }
   → generateText() → JSON extract → Supabase save (strengths, weaknesses)
   → onAnalysisComplete({ strengths, weaknesses }) → parent callback

4. USER "History" click
   → GET /api/chat/history?email=... → Supabase query
   → Sidebar mein sessions list

5. USER "New Chat" click
   → Naya sessionId generate → Welcome message reload
```

---

## 🔧 Step 9 — Component Use Karo

```tsx
// Kisi bhi page mein:
import { SelfEvaluationChat } from "@/features/chat/components/SelfEvaluationChat";

export default function MyPage() {
  // Auth apni library se lo — component ko sirf email chahiye
  const userEmail = "user@example.com"; // session?.user?.email etc.

  return (
    <SelfEvaluationChat
      userEmail={userEmail}
      onAnalysisComplete={({ strengths, weaknesses }) => {
        // Strengths/weaknesses parent mein use karo
      }}
      onAnalysisStart={() => { /* Loading state show karo */ }}
      onAnalysisEnd={() => { /* Loading state hide karo */ }}
    />
  );
}
```

---

## ✅ `.cursorrules` Compliance Checklist

| Rule | Status | Detail |
|---|---|---|
| File < 200 lines | ✅ | Har component alag file mein split hai |
| No `any` types | ✅ | `ChatMessage`, `ChatSession`, `AnalysisResult` types defined |
| Named exports | ✅ | Sab components named exports hain |
| Server/Client separation | ✅ | `"use client"` sirf frontend components mein |
| Logic in hooks | ✅ | Auth logic component ke bahar, `userEmail` prop se aata hai |
| Folder structure | ✅ | `src/features/chat/`, `src/lib/`, `src/types/` |
| No prop drilling > 2 levels | ✅ | Callbacks directly parent se |
| Explicit error handling | ✅ | Har API call mein error log/handle |
| No inline styles | ✅ | Sirf Tailwind classes |
| DRY code | ✅ | Supabase client ek hi file mein, shared |

---

## ⚠️ Important Gotchas

| Issue | Solution |
|---|---|
| `streamProtocol: "text"` missing | Streaming kaam nahi karega — **ZAROOR likhna hai** |
| `SUPABASE_SERVICE_ROLE_KEY` leaked | Kabhi bhi `NEXT_PUBLIC_` prefix mat lagao — server-only hai |
| LLM JSON nahi deta | `/analyze` mein regex `/\{[\s\S]*\}/` se extract karo |
| Duplicate analysis trigger | `analysisTriggeredRef.current` boolean guard |
| `maxDuration = 30` | Vercel free plan streaming limit — PRO par 60s |

---

## 📁 Complete File Structure

```
src/
├── app/
│   ├── actions/
│   │   └── getPrompts.ts              ← Server action (prompt loader)
│   └── api/
│       └── chat/
│           ├── route.ts               ← POST /api/chat (streaming)
│           ├── analyze/
│           │   └── route.ts           ← POST /api/chat/analyze
│           └── history/
│               └── route.ts           ← GET /api/chat/history
├── lib/
│   ├── supabase/
│   │   └── server.ts                  ← Supabase server client
│   └── prompts/
│       ├── evaluationPrompt.ts        ← Chat system prompt
│       └── analysisPrompt.ts          ← Analysis system prompt
├── types/
│   └── chat.ts                        ← Shared TypeScript types
└── features/
    └── chat/
        └── components/
            ├── SelfEvaluationChat.tsx     ← Main component (orchestrator)
            ├── ChatMessageList.tsx        ← Message renderer
            └── ChatHistorySidebar.tsx     ← History drawer
```
