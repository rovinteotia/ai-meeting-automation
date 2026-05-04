import "server-only";

import { z } from "zod";
import { llmEnv } from "@/lib/env";
import type { Project } from "@/features/projects/project.types";
import { openai } from "@/server/integrations/llm";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

/**
 * Zod schema for the raw JSON returned by the LLM.
 *
 * Design decisions:
 * - `participants` cap raised to 20 — group chats can easily have >8 members
 *   and we must not discard valid payloads just because the chat is large.
 * - `signals[].detail` is optional (`.optional().default("")`) because some
 *   models return signals without the detail field when context is sparse.
 * - `projectName` falls back to "" and is coerced — the caller already
 *   falls back to chatTopic when projectName is empty.
 * - All string fields are `.trim()`-ed to guard against whitespace-only values.
 */
const ProjectAnalysisSchema = z.object({
  isProject: z.boolean(),
  classification: z.enum(["project", "workstream", "status-only", "personal", "misc"]),
  projectName: z.string().trim().max(100).default(""),
  confidence: z.number().min(0).max(100),
  summary: z.string().trim().min(1).max(700),
  currentWork: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  blockers: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  // Raised from 8 → 20: real group chats regularly exceed 8 participants.
  participants: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  signals: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        // detail is optional in LLM output — default to empty string to avoid
        // "Invalid input: expected string, received undefined" ZodErrors.
        detail: z.string().trim().max(180).optional().default(""),
      })
    )
    .max(4)
    .default([]),
  // The inferred admin/organizer — optional because not all chats have a clear owner.
  projectOwner: z.string().trim().max(80).optional().default(""),
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MIN_PROJECT_CONFIDENCE = 55;

/** Max LLM retries on HTTP 429 (rate limit) before giving up for this chat. */
const LLM_MAX_RETRIES = 3;
/** Initial backoff in ms; doubles on each retry (exponential). */
const LLM_INITIAL_BACKOFF_MS = 5_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

/**
 * Calls the LLM with exponential-backoff retry on HTTP 429 responses.
 * The OpenAI SDK wraps rate-limit responses in an `APIError` whose
 * `status` property is `429`.
 */
async function callLlmWithRetry(
  input: ProjectAnalysisInput,
  retries = LLM_MAX_RETRIES,
  backoff = LLM_INITIAL_BACKOFF_MS
): Promise<string | null> {
  try {
    const completion = await openai.chat.completions.create({
      model: llmEnv.LLM_MODEL_NAME,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You classify Microsoft Teams group chats for a project dashboard.

Privacy rule: never quote or reproduce raw chat messages. Return only derived project metadata.

## Activity Rule (STRICTLY ENFORCE)
Only classify a chat as a project or workstream (isProject: true) if it shows RECENT, REGULAR activity:
- At least one message must have been sent within the last 30 days from today.
- Messages should appear consistently over time, not as a single one-off burst.
- If the chat has gone silent (no messages in the last 30 days), set isProject to false and classification to "status-only" or "misc" — even if the topic sounds like a project.

## Project Classification
Treat engineering delivery, product work, implementation updates, repos, blockers, stories, clients, releases, and recurring status around a concrete initiative as project/workstream evidence.
Exclude purely personal, social, generic announcements, or one-off availability chatter unless it is clearly attached to an active project.

## Project Owner Rule
The projectOwner is the group admin or organizer — the person who:
- Created or set up the chat / named the group
- Most frequently assigns tasks, sets agendas, shares deadlines, or directs others
- Sends coordination messages like "please complete by...", "next steps:", "everyone please..."
If multiple people share this role, pick the most dominant one. If it is genuinely unclear, return an empty string.

Return compact JSON with exactly these fields — all fields are required:
{
  "isProject": boolean,
  "classification": "project" | "workstream" | "status-only" | "personal" | "misc",
  "projectName": string (1-100 chars; use chat title if unsure),
  "confidence": number (0-100),
  "summary": string (1-700 chars),
  "currentWork": string[] (max 5 items, max 180 chars each),
  "blockers": string[] (max 4 items, max 180 chars each),
  "participants": string[] (list all unique participant names, max 80 chars each),
  "projectOwner": string (display name of the inferred admin/organizer, or "" if unclear),
  "signals": [{"label": string (max 60 chars), "detail": string (max 180 chars)}] (max 4 items)
}

Use professional English. If not a project, still fill all fields briefly, but set isProject to false.`,
        },
        { role: "user", content: buildPrompt(input) },
      ],
    });

    return completion.choices[0]?.message.content ?? null;
  } catch (error) {
    // The OpenAI SDK throws APIError for HTTP-level failures.
    // status 429 = rate limited — retry with exponential backoff.
    const apiError = error as { status?: number };
    if (apiError?.status === 429 && retries > 0) {
      const jitter = Math.random() * 1000;
      const delay = backoff + jitter;
      console.warn(
        `[Project AI] LLM rate-limited (429). Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return callLlmWithRetry(input, retries - 1, backoff * 2);
    }

    throw error;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Analyzes a Teams group chat via LLM and returns a structured Project object,
 * or null if the chat is not a recognisable project/workstream.
 *
 * @throws Re-throws any non-429 LLM errors so `getProjects` can log them.
 */
export async function analyzeChatAsProject(
  input: ProjectAnalysisInput
): Promise<Project | null> {
  if (input.messages.length === 0) {
    return null;
  }

  const raw = await callLlmWithRetry(input);
  if (!raw) {
    return null;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    console.error("[Project AI] Failed to parse LLM JSON response", error);
    return null;
  }

  const parsed = ProjectAnalysisSchema.safeParse(parsedJson);
  if (!parsed.success) {
    console.error("[Project AI] LLM response failed schema validation", parsed.error);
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
    // Fall back to chatTopic when the LLM returns an empty projectName.
    name: analysis.projectName || input.chatTopic,
    source: "teams-chat",
    classification,
    confidence: Math.round(analysis.confidence),
    summary: analysis.summary,
    currentWork: analysis.currentWork,
    blockers: analysis.blockers,
    participants: analysis.participants,
    signals: analysis.signals,
    // Empty string means the LLM could not determine an owner — treat as null.
    projectOwner: analysis.projectOwner || null,
    messageWindow: getMessageWindow(input.messages),
    createdDateTime: input.createdDateTime,
    lastUpdatedDateTime: input.lastUpdatedDateTime,
    webUrl: input.webUrl,
  };
}
