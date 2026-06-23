import type { z } from "zod";
import type {
  GraphChatMessageSchema,
  GraphChatMemberSchema,
  GraphChatSchema,
} from "@/features/projects/lib/project.schemas";

export type GraphChat = z.infer<typeof GraphChatSchema>;
export type GraphChatMessage = z.infer<typeof GraphChatMessageSchema>;
export type GraphChatMember = z.infer<typeof GraphChatMemberSchema>;

export type ProjectSignal = {
  label: string;
  detail: string;
};

export type ProjectHealth = "on-track" | "at-risk" | "blocked" | "needs-review";

export type ProjectKnowledgeSource = {
  title: string;
  path: string;
};

export type Project = {
  id: string;
  name: string;
  source: "teams-chat";
  confidence: number;
  classification: "project" | "workstream";
  health: ProjectHealth;
  summary: string;
  contextSummary: string;
  keyCapabilities: string[];
  techStack: string[];
  stakeholders: string[];
  businessOutcomes: string[];
  knowledgeSources: ProjectKnowledgeSource[];
  objectives: string[];
  currentWork: string[];
  recentHighlights: string[];
  nextSteps: string[];
  blockers: string[];
  participants: string[];
  signals: ProjectSignal[];
  sourceChatIds: string[];
  sourceChatTitles: string[];
  /** The inferred admin/organizer of the group chat — detected from message patterns. */
  projectOwner?: string | null;
  messageWindow: {
    messageCount: number;
    firstMessageAt?: string | null;
    lastMessageAt?: string | null;
  };
  createdDateTime?: string | null;
  lastUpdatedDateTime?: string | null;
  webUrl?: string | null;
};

export type ProjectCacheRow = {
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: Project;
};

export type ProjectCacheResolution =
  | { kind: "fresh"; project: Project }
  | { kind: "stale"; project: Project }
  | { kind: "miss" };
