import "server-only";

import { z } from "zod";
import type { Project, ProjectSignal } from "@/features/projects/project.types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import type { ProjectKnowledgeContext } from "@/features/projects/server/project-knowledge.service";
import { openai } from "@/server/clients/openai-client";
import { llmEnv } from "@/shared/config/env";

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
  participantNames: string[];
  eligibleOwners?: string[];
};

const EMPTY_KNOWLEDGE_CONTEXT: ProjectKnowledgeContext = {
  sources: [],
  excerpts: [],
};

const ProjectAnalysisSchema = z.object({
  isProject: z.boolean(),
  classification: z.enum(["project", "workstream", "status-only", "personal", "misc"]),
  projectName: z.string().trim().max(100).default(""),
  confidence: z.number().min(0).max(100),
  health: z.enum(["on-track", "at-risk", "blocked", "needs-review"]).default("needs-review"),
  summary: z.string().trim().min(1).max(700),
  contextSummary: z.string().trim().max(700).default(""),
  keyCapabilities: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  techStack: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  stakeholders: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  businessOutcomes: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  objectives: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  currentWork: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  recentHighlights: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  nextSteps: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  blockers: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
  participants: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  signals: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        detail: z.string().trim().max(180).optional().default(""),
      })
    )
    .max(4)
    .default([]),
  projectOwner: z.string().trim().max(80).optional().default(""),
});

type ParsedProjectAnalysis = z.infer<typeof ProjectAnalysisSchema>;

const MIN_PROJECT_CONFIDENCE = 55;
const RECENT_ACTIVITY_WINDOW_DAYS = 14;
const LLM_MAX_RETRIES = 1;
const LLM_INITIAL_BACKOFF_MS = 2_000;
const LLM_RATE_LIMIT_COOLDOWN_MS = 5 * 60 * 1000;
let llmRateLimitedUntil = 0;
const WORK_KEYWORDS = [
  "project",
  "workstream",
  "integration",
  "deploy",
  "deployment",
  "release",
  "api",
  "repo",
  "repository",
  "testing",
  "test",
  "auth",
  "bug",
  "fix",
  "issue",
  "blocker",
  "story",
  "sprint",
  "task",
  "deadline",
  "client",
  "approval",
  "migration",
  "implementation",
  "feature",
  "frontend",
  "backend",
];
const BLOCKER_KEYWORDS = ["blocker", "blocked", "issue", "error", "failure", "stuck", "delay"];
const NON_PROJECT_KEYWORDS = ["birthday", "lunch", "leave", "holiday", "party", "weekend"];
const SUMMARY_TOPIC_RULES = [
  { keyword: "integration", summary: "Integration work is actively being coordinated." },
  { keyword: "auth", summary: "Authentication and access setup are being worked through." },
  { keyword: "testing", summary: "Testing and validation are part of the current delivery work." },
  { keyword: "test", summary: "Testing and validation are part of the current delivery work." },
  { keyword: "deploy", summary: "Deployment-related tasks are currently in progress." },
  { keyword: "release", summary: "Release planning or rollout activity is underway." },
  { keyword: "api", summary: "API-related implementation is part of the active workstream." },
  { keyword: "frontend", summary: "Frontend implementation updates are being discussed." },
  { keyword: "backend", summary: "Backend implementation work is currently active." },
  { keyword: "client", summary: "Client-facing coordination or delivery updates are ongoing." },
  { keyword: "approval", summary: "Approvals and dependencies are being tracked as part of delivery." },
];
const BLOCKER_SUMMARY_RULES = [
  { keyword: "error", summary: "Recent discussion points to technical errors affecting progress." },
  { keyword: "failure", summary: "Failure states or broken flows are blocking part of the work." },
  { keyword: "blocked", summary: "Some tasks are currently blocked and need follow-up." },
  { keyword: "blocker", summary: "Blockers have been raised in the recent project discussion." },
  { keyword: "issue", summary: "Open issues are affecting ongoing delivery work." },
  { keyword: "delay", summary: "Recent updates suggest delivery delays or follow-up dependencies." },
];

function parseIsoDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getRecentActivityCutoff(): Date {
  return new Date(Date.now() - RECENT_ACTIVITY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

function getRecentMessages(messages: ChatMessageSnippet[]): ChatMessageSnippet[] {
  const cutoff = getRecentActivityCutoff();
  return messages.filter((message) => {
    const createdAt = parseIsoDate(message.createdDateTime);
    return createdAt !== null && createdAt >= cutoff;
  });
}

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

function normalizeParticipantNames(participantNames: string[]): string[] {
  return [...new Set(participantNames.map((name) => name.trim()).filter(Boolean))];
}

function normalizeParsedAnalysisPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const candidate = payload as {
    contextSummary?: unknown;
    keyCapabilities?: unknown;
    techStack?: unknown;
    stakeholders?: unknown;
    businessOutcomes?: unknown;
    objectives?: unknown;
    currentWork?: unknown;
    recentHighlights?: unknown;
    nextSteps?: unknown;
    blockers?: unknown;
    participants?: unknown;
    signals?: unknown;
  };

  return {
    ...candidate,
    contextSummary:
      typeof candidate.contextSummary === "string"
        ? candidate.contextSummary.slice(0, 700)
        : candidate.contextSummary,
    keyCapabilities: Array.isArray(candidate.keyCapabilities)
      ? candidate.keyCapabilities.slice(0, 5)
      : candidate.keyCapabilities,
    techStack: Array.isArray(candidate.techStack)
      ? candidate.techStack.slice(0, 8)
      : candidate.techStack,
    stakeholders: Array.isArray(candidate.stakeholders)
      ? candidate.stakeholders.slice(0, 8)
      : candidate.stakeholders,
    businessOutcomes: Array.isArray(candidate.businessOutcomes)
      ? candidate.businessOutcomes.slice(0, 5)
      : candidate.businessOutcomes,
    objectives: Array.isArray(candidate.objectives)
      ? candidate.objectives.slice(0, 4)
      : candidate.objectives,
    currentWork: Array.isArray(candidate.currentWork)
      ? candidate.currentWork.slice(0, 5)
      : candidate.currentWork,
    recentHighlights: Array.isArray(candidate.recentHighlights)
      ? candidate.recentHighlights.slice(0, 4)
      : candidate.recentHighlights,
    nextSteps: Array.isArray(candidate.nextSteps)
      ? candidate.nextSteps.slice(0, 5)
      : candidate.nextSteps,
    blockers: Array.isArray(candidate.blockers)
      ? candidate.blockers.slice(0, 4)
      : candidate.blockers,
    participants: Array.isArray(candidate.participants)
      ? candidate.participants.slice(0, 20)
      : candidate.participants,
    signals: Array.isArray(candidate.signals) ? candidate.signals.slice(0, 4) : candidate.signals,
  };
}

function normalizeProjectOwner(
  projectOwner: string,
  eligibleOwners: string[] | undefined
): string | null {
  if (!projectOwner.trim() || !eligibleOwners?.length) {
    return null;
  }

  const normalizedOwner = projectOwner.trim().toLocaleLowerCase();
  const matchingOwner = eligibleOwners.find(
    (candidate) => candidate.trim().toLocaleLowerCase() === normalizedOwner
  );

  return matchingOwner ? `${matchingOwner.trim()} (Project Manager)` : null;
}

function buildPrompt(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext
): string {
  const safeKnowledgeContext = knowledgeContext ?? EMPTY_KNOWLEDGE_CONTEXT;
  const snippets = recentMessages
    .map((message, index) => {
      const when = message.createdDateTime ?? "unknown time";
      return `${index + 1}. [${when}] ${message.author}: ${message.content}`;
    })
    .join("\n");

  return `Chat title: ${input.chatTopic}
Chat last updated: ${input.lastUpdatedDateTime ?? "unknown"}
Recent activity cutoff: ${getRecentActivityCutoff().toISOString()}
Participants in this chat: ${
    input.participantNames.length ? input.participantNames.join(", ") : "None supplied"
  }
Eligible project owners (admins/organizers only): ${
    input.eligibleOwners?.length ? input.eligibleOwners.join(", ") : "None supplied"
  }
  Knowledge sources matched from local documentation: ${
    safeKnowledgeContext.sources.length
      ? safeKnowledgeContext.sources.map((source) => `${source.title} (${source.path})`).join(", ")
      : "None matched"
  }

Relevant documentation context:
${safeKnowledgeContext.excerpts.join("\n\n") || "No documentation context matched for this chat."}

Recent sanitized messages:
${snippets || "No readable recent messages."}`;
}

async function callLlmWithRetry(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext,
  retries = LLM_MAX_RETRIES,
  backoff = LLM_INITIAL_BACKOFF_MS
): Promise<string | null> {
  if (Date.now() < llmRateLimitedUntil) {
    return null;
  }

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

## Activity Rule
Only classify a chat as a project or workstream when the recent messages from the last 14 days clearly show ongoing work.
Ignore stale chats and old historical threads.

## Project Classification
Treat engineering delivery, product work, implementation updates, repos, blockers, stories, clients, releases, recurring status, approvals, integrations, and testing as project/workstream evidence.
Exclude purely personal, social, generic announcements, or one-off availability chatter unless clearly tied to active work.

## Project Owner Rule
The projectOwner must be selected only from the provided eligible project owners list.
If no eligible owner is clearly supported, return an empty string.

## Participants Rule
participants must contain only users from the provided chat participants list.
Do not invent or infer people outside that list.

Return compact JSON with exactly these fields:
{
  "isProject": boolean,
  "classification": "project" | "workstream" | "status-only" | "personal" | "misc",
  "projectName": string,
  "confidence": number,
  "health": "on-track" | "at-risk" | "blocked" | "needs-review",
  "summary": string,
  "contextSummary": string,
  "keyCapabilities": string[],
  "techStack": string[],
  "stakeholders": string[],
  "businessOutcomes": string[],
  "objectives": string[],
  "currentWork": string[],
  "recentHighlights": string[],
  "nextSteps": string[],
  "blockers": string[],
  "participants": string[],
  "projectOwner": string,
  "signals": [{"label": string, "detail": string}]
}

Important formatting rule:
- contextSummary must combine the most relevant project intent from chat + documentation context without quoting source text verbatim.
- keyCapabilities, techStack, stakeholders, businessOutcomes, objectives, currentWork, recentHighlights, nextSteps and blockers must be concise derived bullets.
- objectives, currentWork, recentHighlights, nextSteps and blockers must be short summarized bullets in professional English.
- currentWork and blockers must be short summarized bullets in professional English.
- Do not copy raw chat lines, greetings, links, or verbatim sentences from messages.
- Each bullet should be a clean derived summary of the work or blocker.`,
        },
        { role: "user", content: buildPrompt(input, recentMessages, knowledgeContext) },
      ],
    });

    return completion.choices[0]?.message.content ?? null;
  } catch (error) {
    const apiError = error as { status?: number };
    if (apiError?.status === 429 && retries > 0) {
      const jitter = Math.random() * 1000;
      const delay = backoff + jitter;
      console.warn(
        `[Project AI] LLM rate-limited (429). Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return callLlmWithRetry(input, recentMessages, knowledgeContext, retries - 1, backoff * 2);
    }

    if (apiError?.status === 429) {
      llmRateLimitedUntil = Date.now() + LLM_RATE_LIMIT_COOLDOWN_MS;
      console.warn("[Project AI] LLM rate limit persisted after retries. Falling back to heuristics.");
      return null;
    }

    throw error;
  }
}

function countKeywordHits(text: string, keywords: string[]): number {
  const normalizedText = text.toLocaleLowerCase();
  return keywords.reduce(
    (score, keyword) => score + (normalizedText.includes(keyword) ? 1 : 0),
    0
  );
}

function takeRelevantMessageLines(
  messages: ChatMessageSnippet[],
  keywords: string[],
  limit: number
): string[] {
  const items: string[] = [];

  for (const message of messages) {
    if (items.length >= limit) {
      break;
    }

    const content = message.content.trim();
    if (!content) {
      continue;
    }

    if (countKeywordHits(content, keywords) === 0) {
      continue;
    }

    const normalized = content.replace(/\s+/g, " ").slice(0, 180);
    if (!items.includes(normalized)) {
      items.push(normalized);
    }
  }

  return items;
}

function buildSummarizedItems(
  messages: ChatMessageSnippet[],
  rules: Array<{ keyword: string; summary: string }>,
  fallback: string,
  limit: number
): string[] {
  const combinedText = messages.map((message) => message.content).join("\n").toLocaleLowerCase();
  const items: string[] = [];

  for (const rule of rules) {
    if (items.length >= limit) {
      break;
    }

    if (combinedText.includes(rule.keyword) && !items.includes(rule.summary)) {
      items.push(rule.summary);
    }
  }

  if (items.length === 0 && messages.length > 0) {
    items.push(fallback);
  }

  return items.slice(0, limit);
}

function buildHeuristicSignals(
  recentMessages: ChatMessageSnippet[],
  participantNames: string[]
): ProjectSignal[] {
  const signals: ProjectSignal[] = [
    {
      label: "Recent activity",
      detail: `${recentMessages.length} recent messages in the last ${RECENT_ACTIVITY_WINDOW_DAYS} days`,
    },
  ];

  if (participantNames.length > 0) {
    signals.push({
      label: "Active participants",
      detail: `${participantNames.length} people in this chat`,
    });
  }

  const blockerMessages = takeRelevantMessageLines(recentMessages, BLOCKER_KEYWORDS, 1);
  if (blockerMessages.length > 0) {
    signals.push({
      label: "Delivery risk",
      detail: "Recent messages mention blockers or issues",
    });
  }

  return signals.slice(0, 4);
}

function deriveKnowledgeFallback(
  knowledgeContext: ProjectKnowledgeContext
): Pick<Project, "contextSummary" | "keyCapabilities" | "techStack" | "stakeholders" | "businessOutcomes" | "knowledgeSources"> {
  const safeKnowledgeContext = knowledgeContext ?? EMPTY_KNOWLEDGE_CONTEXT;
  const joinedContext = safeKnowledgeContext.excerpts.join(" ");
  const sentences = joinedContext
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  return {
    contextSummary: sentences[0] ?? "",
    keyCapabilities: sentences.slice(1, 4),
    techStack: [],
    stakeholders: [],
    businessOutcomes: sentences.slice(4, 7),
    knowledgeSources: safeKnowledgeContext.sources,
  };
}

function inferHealthFromMessages(recentMessages: ChatMessageSnippet[]): Project["health"] {
  const combinedText = recentMessages.map((message) => message.content).join("\n").toLocaleLowerCase();

  if (BLOCKER_KEYWORDS.some((keyword) => combinedText.includes(keyword))) {
    if (combinedText.includes("blocked") || combinedText.includes("stuck")) {
      return "blocked";
    }

    return "at-risk";
  }

  if (recentMessages.length <= 2) {
    return "needs-review";
  }

  return "on-track";
}

function buildFallbackProject(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext
): Project | null {
  const combinedText = `${input.chatTopic}\n${recentMessages.map((message) => message.content).join("\n")}`;
  const workScore = countKeywordHits(combinedText, WORK_KEYWORDS);
  const nonProjectScore = countKeywordHits(combinedText, NON_PROJECT_KEYWORDS);
  const uniqueAuthors = new Set(recentMessages.map((message) => message.author.trim()).filter(Boolean)).size;

  if (workScore < 2 || workScore <= nonProjectScore) {
    return null;
  }

  const currentWork = buildSummarizedItems(
    recentMessages,
    SUMMARY_TOPIC_RULES,
    "Recent project-related delivery work is active in this group chat.",
    5
  );
  const rawBlockers = takeRelevantMessageLines(recentMessages, BLOCKER_KEYWORDS, 4);
  const blockers =
    rawBlockers.length > 0
      ? buildSummarizedItems(
          recentMessages,
          BLOCKER_SUMMARY_RULES,
          "Recent discussion indicates blockers affecting project progress.",
          4
        )
      : [];
  const objectives = buildSummarizedItems(
    recentMessages,
    SUMMARY_TOPIC_RULES,
    `The team is coordinating delivery activity for ${input.chatTopic}.`,
    3
  );
  const recentHighlights =
    currentWork.length > 0
      ? currentWork.slice(0, 3)
      : ["Recent project discussion indicates delivery activity is ongoing."];
  const nextSteps =
    blockers.length > 0
      ? [
          "Resolve the active blocker threads and confirm ownership for follow-up.",
          "Share the next status update once dependencies are cleared.",
        ]
      : [
          "Continue progressing the active delivery items discussed in the chat.",
          "Post the next concrete milestone update in the project thread.",
        ];
  const participants = normalizeParticipantNames(input.participantNames);
  const knowledgeFallback = deriveKnowledgeFallback(knowledgeContext);

  return normalizeStoredProject({
    id: input.chatId,
    name: input.chatTopic,
    source: "teams-chat",
    classification: workScore >= 4 ? "project" : "workstream",
    confidence: Math.min(78, 58 + workScore * 4 + Math.min(uniqueAuthors, 3)),
    health: inferHealthFromMessages(recentMessages),
    summary: `Recent chat activity suggests active delivery work around ${input.chatTopic}. This project was identified using deterministic activity signals because the AI output was unavailable or low-confidence.`,
    contextSummary: knowledgeFallback.contextSummary,
    keyCapabilities: knowledgeFallback.keyCapabilities,
    techStack: knowledgeFallback.techStack,
    stakeholders: knowledgeFallback.stakeholders,
    businessOutcomes: knowledgeFallback.businessOutcomes,
    knowledgeSources: knowledgeFallback.knowledgeSources,
    objectives,
    currentWork,
    recentHighlights,
    nextSteps,
    blockers,
    participants,
    signals: buildHeuristicSignals(recentMessages, participants),
    projectOwner: null,
    messageWindow: getMessageWindow(recentMessages),
    createdDateTime: input.createdDateTime,
    lastUpdatedDateTime: input.lastUpdatedDateTime,
    webUrl: input.webUrl,
  });
}

function buildProjectFromAnalysis(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext,
  analysis: ParsedProjectAnalysis
): Project | null {
  const classification =
    analysis.classification === "project" || analysis.classification === "workstream"
      ? analysis.classification
      : null;

  if (!analysis.isProject || !classification || analysis.confidence < MIN_PROJECT_CONFIDENCE) {
    return null;
  }

  return normalizeStoredProject({
    id: input.chatId,
    name: analysis.projectName || input.chatTopic,
    source: "teams-chat",
    classification,
    confidence: Math.round(analysis.confidence),
    health: analysis.health,
    summary: analysis.summary,
    contextSummary: analysis.contextSummary,
    keyCapabilities: analysis.keyCapabilities,
    techStack: analysis.techStack,
    stakeholders: analysis.stakeholders,
    businessOutcomes: analysis.businessOutcomes,
    knowledgeSources: knowledgeContext.sources,
    objectives: analysis.objectives,
    currentWork: analysis.currentWork,
    recentHighlights: analysis.recentHighlights,
    nextSteps: analysis.nextSteps,
    blockers: analysis.blockers,
    participants: normalizeParticipantNames(input.participantNames),
    signals: analysis.signals,
    projectOwner: normalizeProjectOwner(analysis.projectOwner, input.eligibleOwners),
    messageWindow: getMessageWindow(recentMessages),
    createdDateTime: input.createdDateTime,
    lastUpdatedDateTime: input.lastUpdatedDateTime,
    webUrl: input.webUrl,
  });
}

export async function analyzeChatAsProject(
  input: ProjectAnalysisInput,
  knowledgeContext: ProjectKnowledgeContext
): Promise<Project | null> {
  const safeKnowledgeContext = knowledgeContext ?? EMPTY_KNOWLEDGE_CONTEXT;
  if (input.messages.length === 0) {
    return null;
  }

  const recentMessages = getRecentMessages(input.messages);
  if (recentMessages.length === 0) {
    return null;
  }

  try {
    const raw = await callLlmWithRetry(input, recentMessages, safeKnowledgeContext);
    if (raw) {
      const parsedJson = JSON.parse(raw);
      const parsed = ProjectAnalysisSchema.safeParse(normalizeParsedAnalysisPayload(parsedJson));

      if (parsed.success) {
        const llmProject = buildProjectFromAnalysis(
          input,
          recentMessages,
          safeKnowledgeContext,
          parsed.data
        );
        if (llmProject) {
          return llmProject;
        }
      } else {
        console.error("[Project AI] LLM response failed schema validation", parsed.error);
      }
    }
  } catch (error) {
    console.error("[Project AI] Failed to analyze chat with LLM", error);
  }

  return buildFallbackProject(input, recentMessages, safeKnowledgeContext);
}
