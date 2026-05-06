import "server-only";

import type { Project } from "@/features/projects/project.types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import type { ProjectKnowledgeContext } from "@/features/projects/server/project-knowledge.service";
import {
  ProjectAnalysisSchema,
  normalizeParsedAnalysisPayload,
  type ParsedProjectAnalysis,
} from "@/features/projects/server/project-ai-schema";
import {
  buildPrompt,
  getRecentActivityCutoff,
  LLM_SYSTEM_PROMPT,
} from "@/features/projects/server/project-ai-prompt";
import { buildFallbackProject } from "@/features/projects/server/project-heuristic.service";
import { openai } from "@/server/clients/openai-client";
import { llmEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";

// ---------------------------------------------------------------------------
// Public types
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
  participantNames: string[];
  eligibleOwners?: string[];
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MIN_PROJECT_CONFIDENCE = 55;
const LLM_MAX_RETRIES = 1;
const LLM_INITIAL_BACKOFF_MS = 2_000;
const LLM_RATE_LIMIT_COOLDOWN_MS = 5 * 60 * 1000;
let llmRateLimitedUntil = 0;

// ---------------------------------------------------------------------------
// Date / message helpers
// ---------------------------------------------------------------------------

function parseIsoDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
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

// ---------------------------------------------------------------------------
// Project owner normalization
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// LLM call with retry
// ---------------------------------------------------------------------------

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
        { role: "system", content: LLM_SYSTEM_PROMPT },
        { role: "user", content: buildPrompt(input, recentMessages, knowledgeContext) },
      ],
    });

    return completion.choices[0]?.message.content ?? null;
  } catch (error) {
    const apiError = error as { status?: number };
    if (apiError?.status === 429 && retries > 0) {
      const jitter = Math.random() * 1000;
      const delay = backoff + jitter;
      logErrorTrace("LLM rate-limited (429), retrying", null, {
        delay: Math.round(delay),
        retriesLeft: retries,
      });
      await new Promise((resolve) => setTimeout(resolve, delay));
      return callLlmWithRetry(input, recentMessages, knowledgeContext, retries - 1, backoff * 2);
    }

    if (apiError?.status === 429) {
      llmRateLimitedUntil = Date.now() + LLM_RATE_LIMIT_COOLDOWN_MS;
      logErrorTrace("LLM rate limit persisted after retries, falling back to heuristics", null);
      return null;
    }

    throw error;
  }
}

// ---------------------------------------------------------------------------
// Build project from LLM analysis
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const EMPTY_KNOWLEDGE_CONTEXT: ProjectKnowledgeContext = {
  sources: [],
  excerpts: [],
};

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
        logErrorTrace("LLM response failed schema validation", parsed.error);
      }
    }
  } catch (error) {
    logErrorTrace("Failed to analyze chat with LLM", error);
  }

  return buildFallbackProject(input, recentMessages, safeKnowledgeContext);
}
