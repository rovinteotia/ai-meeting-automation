import "server-only";
import type { Project, ProjectSignal } from "@/features/projects/types/project-types";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import type { ChatMessageSnippet, ProjectAnalysisInput } from "@/features/projects/server/ai/service";
import type { ProjectKnowledgeContext } from "@/features/projects/server/analysis/knowledge.service";
import {
  BLOCKER_KEYWORDS,
  BLOCKER_SUMMARY_RULES,
  NON_PROJECT_KEYWORDS,
  RECENT_ACTIVITY_WINDOW_DAYS,
  SUMMARY_TOPIC_RULES,
  WORK_KEYWORDS,
} from "@/features/projects/server/ai/prompt";

// ---------------------------------------------------------------------------
// Heuristic helpers
// ---------------------------------------------------------------------------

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

function normalizeParticipantNames(participantNames: string[]): string[] {
  return [...new Set(participantNames.map((name) => name.trim()).filter(Boolean))];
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

function deriveKnowledgeFallback(
  knowledgeContext: ProjectKnowledgeContext
): Pick<Project, "contextSummary" | "keyCapabilities" | "techStack" | "stakeholders" | "businessOutcomes" | "knowledgeSources"> {
  const safeKnowledgeContext = knowledgeContext ?? { sources: [], excerpts: [] };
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

// ---------------------------------------------------------------------------
// Public: Heuristic fallback builder
// ---------------------------------------------------------------------------

export function buildFallbackProject(
  input: ProjectAnalysisInput,
  recentMessages: ChatMessageSnippet[],
  knowledgeContext: ProjectKnowledgeContext
): Project | null {
  const combinedText = `${input.chatTopic}\n${recentMessages.map((message) => message.content).join("\n")}`;
  
  let workScore = countKeywordHits(combinedText, WORK_KEYWORDS);
  const nonProjectScore = countKeywordHits(combinedText, NON_PROJECT_KEYWORDS);
  const uniqueAuthors = new Set(recentMessages.map((message) => message.author.trim()).filter(Boolean)).size;

  // Dynamically boost the project score if we found matching enterprise documentation.
  // This ensures we don't rely solely on hardcoded keywords if the system has real knowledge context.
  const hasKnowledgeMatch = knowledgeContext && knowledgeContext.sources.length > 0;
  if (hasKnowledgeMatch) {
    workScore += 3;
  }

  if (workScore < 2 || (workScore <= nonProjectScore && !hasKnowledgeMatch)) {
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

