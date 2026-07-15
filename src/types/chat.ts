export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSession {
  session_id: string;
  messages: ChatMessage[];
  strengths?: string[];
  weaknesses?: string[];
  skills?: string[];
  created_at: string;
  updated_at: string;
}

export interface AnalysisResult {
  strengths: string[];
  weaknesses: string[];
  skills: string[];
}
