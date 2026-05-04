import "server-only";

import { z } from "zod";
import { llmEnv } from "@/lib/env";
import { openai } from "@/services/llm";
import type { Project } from "@/types/project";

export type ChatMessageSnippet = {
  author: string;
  createdDateTime?: string | null;
  content: string;
};

export type ProjectAnalysisInput = {
  chatId: string;
  chatTopic: string;
  createdDateTime?: string | null;
  lastUpdatedDateTime?: string | null;
  webUrl?: string | null;
  messages: ChatMessageSnippet[];
};

const ProjectAnalysisSchema = z.object({
  isProject: z.boolean(),
  classification: z.enum(["project", "workstream", "status-only", "personal", "misc"]),
  projectName: z.string().min(1).max(100),
  confidence: z.number().min(0).max(100),
  summary: z.string().min(1).max(700),
  currentWork: z.array(z.string().min(1).max(180)).max(5),
  blockers: z.array(z.string().min(1).max(180)).max(4),
  participants: z.array(z.string().min(1).max(80)).max(8),
  signals: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        detail: z.string().min(1).max(180),
      })
    )
    .max(4),
});

const MIN_PROJECT_CONFIDENCE = 55;

function getMessageWindow(messages: ChatMessageSnippet[]) {
  const ordered = [...messages].sort((a, b) =>
    (a.createdDateTime ?? "").localeCompare(b.createdDateTime ?? "")
  );

  return {
    messageCount: messages.length,
    firstMessageAt: ordered[0]?.createdDateTime ?? null,
    lastMessageAt: ordered[ordered.length - 1]?.createdDateTime ?? null,
  };
}

function buildPrompt(input: ProjectAnalysisInput): string {
  const snippets = input.messages
    .map((message, index) => {
      const when = message.createdDateTime ?? "unknown time";
      return `${index + 1}. [${when}] ${message.author}: ${message.content}`;
    })
    .join("\n");

  return `Chat title: ${input.chatTopic}
Chat last updated: ${input.lastUpdatedDateTime ?? "unknown"}

Recent sanitized messages:
${snippets || "No readable recent messages."}`;
}

export async function analyzeChatAsProject(
  input: ProjectAnalysisInput
): Promise<Project | null> {
  if (input.messages.length === 0) {
    return null;
  }

  const completion = await openai.chat.completions.create({
    model: llmEnv.LLM_MODEL_NAME,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You classify Microsoft Teams group chats for a project dashboard.

Privacy rule: never quote or reproduce raw chat messages. Return only derived project metadata.

Decide whether the chat is an active project/workstream or something else. Treat engineering delivery, product work, implementation updates, repos, blockers, stories, clients, releases, and recurring status around a concrete initiative as project/workstream evidence. Exclude purely personal, social, generic announcements, or one-off availability chatter unless it is attached to a clear project.

Return compact JSON with exactly:
{
  "isProject": boolean,
  "classification": "project" | "workstream" | "status-only" | "personal" | "misc",
  "projectName": string,
  "confidence": number,
  "summary": string,
  "currentWork": string[],
  "blockers": string[],
  "participants": string[],
  "signals": [{"label": string, "detail": string}]
}

Use professional English. If not a project, still fill fields briefly, but set isProject false.`,
      },
      { role: "user", content: buildPrompt(input) },
    ],
  });

  const raw = completion.choices[0]?.message.content;
  if (!raw) {
    return null;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    console.error("[Project AI] Failed to parse analysis JSON", error);
    return null;
  }

  const parsed = ProjectAnalysisSchema.safeParse(parsedJson);
  if (!parsed.success) {
    console.error("[Project AI] Unexpected analysis payload", parsed.error);
    return null;
  }

  const analysis = parsed.data;
  const classification =
    analysis.classification === "project" || analysis.classification === "workstream"
      ? analysis.classification
      : null;

  if (!analysis.isProject || !classification || analysis.confidence < MIN_PROJECT_CONFIDENCE) {
    return null;
  }

  return {
    id: input.chatId,
    name: analysis.projectName || input.chatTopic,
    source: "teams-chat",
    classification,
    confidence: Math.round(analysis.confidence),
    summary: analysis.summary,
    currentWork: analysis.currentWork,
    blockers: analysis.blockers,
    participants: analysis.participants,
    signals: analysis.signals,
    messageWindow: getMessageWindow(input.messages),
    createdDateTime: input.createdDateTime,
    lastUpdatedDateTime: input.lastUpdatedDateTime,
    webUrl: input.webUrl,
  };
}
