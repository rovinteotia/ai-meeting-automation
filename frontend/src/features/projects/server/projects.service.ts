import "server-only";

import { z } from "zod";
import type {
  GraphChat,
  GraphChatMember,
  GraphChatMessage,
  Project,
} from "@/features/projects/project.types";
import { API } from "@/config/constants";
import {
  GraphChatMemberSchema,
  GraphChatMessageSchema,
  GraphChatSchema,
  GraphCollectionResponseSchema,
} from "@/features/projects/lib/project.schemas";
import {
  analyzeChatAsProject,
  type ChatMessageSnippet,
} from "@/features/projects/server/project-ai.service";
import {
  getBatchStoredProjectInsights,
  storeProjectInsight,
} from "@/features/projects/server/project-store";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  GraphAuthError,
} from "@/server/clients/graph-client";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_MESSAGES_PER_CHAT = 50;
const MAX_MESSAGE_CHARS = 500;

/**
 * How many stale chats are reanalyzed concurrently in the background job.
 * Higher than the old sync value is safe here because the background job runs
 * after the HTTP response has already been sent.
 */
const REVALIDATION_CONCURRENCY = 8;

/** Keep in sync with the project-store constant. */
const ANALYSIS_VERSION = 6;

// ---------------------------------------------------------------------------
// In-process runtime cache
// Deduplicates inflight background analysis for the same chat version.
// ---------------------------------------------------------------------------

type ProjectAnalysisCacheEntry = {
  expiresAt: number;
  promise: Promise<Project | null>;
};

const projectAnalysisRuntimeCache = new Map<string, ProjectAnalysisCacheEntry>();
const RUNTIME_CACHE_TTL_MS = 10 * 60 * 1000;

function getProjectAnalysisCacheKey(chat: GraphChat): string {
  return `${chat.id}:${chat.lastUpdatedDateTime ?? "unknown"}`;
}

function getCachedProjectAnalysis(cacheKey: string): Promise<Project | null> | null {
  const entry = projectAnalysisRuntimeCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    projectAnalysisRuntimeCache.delete(cacheKey);
    return null;
  }
  return entry.promise;
}

function cacheProjectAnalysis(
  cacheKey: string,
  promise: Promise<Project | null>
): Promise<Project | null> {
  projectAnalysisRuntimeCache.set(cacheKey, {
    expiresAt: Date.now() + RUNTIME_CACHE_TTL_MS,
    promise,
  });
  void promise.catch(() => projectAnalysisRuntimeCache.delete(cacheKey));
  return promise;
}

// ---------------------------------------------------------------------------
// Eligibility filter
// ---------------------------------------------------------------------------

function isProjectEligibleChat(chat: GraphChat): boolean {
  return (
    (chat.chatType === "group" || chat.chatType === "meeting") &&
    Boolean(chat.topic?.trim())
  );
}

// ---------------------------------------------------------------------------
// Message sanitization
// ---------------------------------------------------------------------------

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function sanitizeMessageContent(content?: string | null): string {
  if (!content) return "";
  return decodeHtmlEntities(
    content
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).slice(0, MAX_MESSAGE_CHARS);
}

function mapMessageToSnippet(message: GraphChatMessage): ChatMessageSnippet | null {
  const content = sanitizeMessageContent(message.body?.content);
  if (!content) return null;
  return {
    author: message.from?.user?.displayName?.trim() || "Unknown participant",
    createdDateTime: message.createdDateTime,
    content,
  };
}

// ---------------------------------------------------------------------------
// Participant helpers
// ---------------------------------------------------------------------------

function getParticipantNames(
  members: GraphChatMember[],
  messages: ChatMessageSnippet[]
): string[] {
  const memberNames = [
    ...new Set(
      members
        .map((m) => m.displayName?.trim())
        .filter((n): n is string => Boolean(n))
    ),
  ];
  if (memberNames.length > 0) return memberNames;
  return [
    ...new Set(
      messages
        .map((m) => m.author.trim())
        .filter((n): n is string => Boolean(n))
    ),
  ];
}

function getMemberRolePriority(member: GraphChatMember): number {
  const roles = (member.roles ?? []).map((r) => r.trim().toLocaleLowerCase());
  if (roles.some((r) => r.includes("owner"))) return 3;
  if (roles.some((r) => r.includes("organizer"))) return 2;
  if (roles.some((r) => r.includes("admin"))) return 1;
  return 0;
}

function getProjectManagerName(members: GraphChatMember[]): string | null {
  const ranked = members
    .map((m) => ({ name: m.displayName?.trim() ?? "", priority: getMemberRolePriority(m) }))
    .filter((m) => m.name && m.priority > 0)
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
  return ranked[0]?.name ?? null;
}

function labelProjectManager(participants: string[], managerName: string | null): string[] {
  if (!participants.length || !managerName) return participants;
  const normalized = managerName.trim().toLocaleLowerCase();
  return participants.map((p) =>
    p.trim().toLocaleLowerCase() === normalized ? `${p} (Project Manager)` : p
  );
}

// ---------------------------------------------------------------------------
// Graph API parsers
// ---------------------------------------------------------------------------

function parseChatMembersPayload(
  rawData: unknown,
  chatId: string
): { members: GraphChatMember[]; nextLink: string } {
  const parsed = z
    .object({
      value: z.array(z.unknown()).optional(),
      "@odata.nextLink": z.string().optional(),
    })
    .safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected chat members payload shape", parsed.error, { chatId });
    return { members: [], nextLink: "" };
  }

  const members = (parsed.data.value ?? [])
    .map((item) => GraphChatMemberSchema.safeParse(item))
    .flatMap((result) => {
      if (result.success) return [result.data];
      logErrorTrace("Microsoft Graph returned an invalid chat member entry", result.error, { chatId });
      return [];
    });

  return { members, nextLink: parsed.data["@odata.nextLink"] ?? "" };
}

// ---------------------------------------------------------------------------
// Graph API fetchers
// ---------------------------------------------------------------------------

export async function getGroupChats(accessToken: string): Promise<GraphChat[]> {
  const params = new URLSearchParams({
    $select: "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
    $top: "50",
  });

  let url = `${API.GRAPH_BASE_URL}/me/chats?${params.toString()}`;
  const chats: GraphChat[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load projects from Microsoft Graph", text, { status: res.status });
      return chats;
    }

    const rawData = await res.json();
    const parsed = GraphCollectionResponseSchema(GraphChatSchema).safeParse(rawData);

    if (!parsed.success) {
      logErrorTrace("Microsoft Graph returned an unexpected projects payload", parsed.error);
      return chats;
    }

    for (const chat of parsed.data.value ?? []) {
      if (isProjectEligibleChat(chat)) {
        chats.push(chat);
      }
    }

    url = parsed.data["@odata.nextLink"] ?? "";
  }

  return chats.sort((a, b) =>
    (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "")
  );
}

async function getChatMessageSnippets(
  accessToken: string,
  chatId: string
): Promise<ChatMessageSnippet[]> {
  const params = new URLSearchParams({ $top: String(MAX_MESSAGES_PER_CHAT) });
  const url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}/messages?${params}`;

  const res = await fetchGraphWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  await assertGraphAuth(res);

  if (!res.ok) {
    const text = await res.text();
    logErrorTrace("Failed to load Teams chat messages from Microsoft Graph", text, {
      chatId,
      status: res.status,
    });
    return [];
  }

  const rawData = await res.json();
  const parsed = GraphCollectionResponseSchema(GraphChatMessageSchema).safeParse(rawData);

  if (!parsed.success) {
    logErrorTrace("Microsoft Graph returned an unexpected chat messages payload", parsed.error, { chatId });
    return [];
  }

  return (parsed.data.value ?? [])
    .map(mapMessageToSnippet)
    .filter((m): m is ChatMessageSnippet => Boolean(m))
    .reverse();
}

async function getChatMembers(accessToken: string, chatId: string): Promise<GraphChatMember[]> {
  let url = `${API.GRAPH_BASE_URL}/me/chats/${encodeURIComponent(chatId)}/members`;
  const members: GraphChatMember[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load Teams chat members from Microsoft Graph", text, {
        chatId,
        status: res.status,
      });
      return [];
    }

    const rawData = await res.json();
    const { members: batch, nextLink } = parseChatMembersPayload(rawData, chatId);
    members.push(...batch);
    url = nextLink;
  }

  return members;
}

// ---------------------------------------------------------------------------
// Batch cache resolution
// ---------------------------------------------------------------------------

type CacheRow = {
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: Project;
};

type CacheResolution =
  | { kind: "fresh"; project: Project }
  | { kind: "stale"; project: Project }
  | { kind: "miss" };

function resolveFromBatchCache(
  chat: GraphChat,
  batchCache: Map<string, CacheRow>
): CacheResolution {
  const row = batchCache.get(chat.id);
  if (!row || row.analysis_version !== ANALYSIS_VERSION) return { kind: "miss" };

  const isFresh = row.chat_last_updated_at === (chat.lastUpdatedDateTime ?? null);
  return isFresh
    ? { kind: "fresh", project: row.project_json }
    : { kind: "stale", project: row.project_json };
}

// ---------------------------------------------------------------------------
// Per-chat analysis (used by background revalidation only)
// ---------------------------------------------------------------------------

async function analyzeChatAndStore(
  accessToken: string,
  chat: GraphChat,
  staleProject: Project | null
): Promise<Project | null> {
  const chatTopic = chat.topic?.trim();
  if (!chatTopic) return null;

  // Deduplicate concurrent inflight analyses for the same chat version.
  const cacheKey = getProjectAnalysisCacheKey(chat);
  const inflight = getCachedProjectAnalysis(cacheKey);
  if (inflight) return inflight;

  const promise = runAnalysis(accessToken, chat, chatTopic, staleProject);
  return cacheProjectAnalysis(cacheKey, promise);
}

async function runAnalysis(
  accessToken: string,
  chat: GraphChat,
  chatTopic: string,
  staleProject: Project | null
): Promise<Project | null> {
  // Fetch messages and members in parallel.
  const [messages, members] = await Promise.all([
    getChatMessageSnippets(accessToken, chat.id),
    getChatMembers(accessToken, chat.id),
  ]);
  const knowledgeContext = await resolveProjectKnowledgeContext({
    chatTopic,
    messageContents: messages.map((message) => message.content),
  });

  const project = await analyzeChatAsProject({
    chatId: chat.id,
    chatTopic,
    createdDateTime: chat.createdDateTime,
    lastUpdatedDateTime: chat.lastUpdatedDateTime,
    webUrl: chat.webUrl,
    messages,
    participantNames: getParticipantNames(members, messages),
    eligibleOwners: [],
  }, knowledgeContext);

  if (!project) return staleProject;

  const managerName = getProjectManagerName(members);
  const participants = labelProjectManager(
    getParticipantNames(members, messages),
    managerName
  );
  const enriched: Project = normalizeStoredProject({ ...project, participants });

  if (!enriched.projectOwner && managerName) {
    enriched.projectOwner = `${managerName} (Project Manager)`;
  }

  await storeProjectInsight(enriched);
  return enriched;
}

// ---------------------------------------------------------------------------
// Sort helper
// ---------------------------------------------------------------------------

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "");
  });
}

// ---------------------------------------------------------------------------
// Public API — two-phase stale-while-revalidate
// ---------------------------------------------------------------------------

export type ProjectsSnapshot = {
  /** Projects ready to render immediately (fresh or stale-cached). */
  projects: Project[];
  /** Chats whose cache entries are stale or missing — must be revalidated. */
  staleChats: Array<{ chat: GraphChat; staleProject: Project | null }>;
};

export async function getProjectDetailsSnapshot(
  accessToken: string,
  projectId: string
): Promise<Project | null> {
  const chats = await getGroupChats(accessToken);
  const chat = chats.find((item) => item.id === projectId);

  if (!chat) {
    return null;
  }

  const batchCache = await getBatchStoredProjectInsights([chat.id]);
  const resolution = resolveFromBatchCache(chat, batchCache as Map<string, CacheRow>);

  if (resolution.kind === "fresh" || resolution.kind === "stale") {
    return resolution.project;
  }

  return analyzeChatAndStore(accessToken, chat, null);
}

/**
 * FAST PATH — runs during the HTTP request, blocks the response.
 *
 * Returns every project currently in Supabase cache (fresh + stale) plus
 * a list of chats that need background reanalysis.
 *
 * Typical latency: 300–600ms (one Graph chats page + one Supabase batch query).
 */
export async function getProjectsSnapshot(accessToken: string): Promise<ProjectsSnapshot> {
  const chats = await getGroupChats(accessToken);
  if (chats.length === 0) return { projects: [], staleChats: [] };

  const batchCache = await getBatchStoredProjectInsights(chats.map((c) => c.id));

  const projects: Project[] = [];
  const staleChats: ProjectsSnapshot["staleChats"] = [];

  for (const chat of chats) {
    const resolution = resolveFromBatchCache(chat, batchCache as Map<string, CacheRow>);

    if (resolution.kind === "fresh") {
      // Perfect cache hit — serve instantly, no revalidation needed.
      projects.push(resolution.project);
    } else if (resolution.kind === "stale") {
      // Serve stale data now; schedule reanalysis for next-request freshness.
      projects.push(resolution.project);
      staleChats.push({ chat, staleProject: resolution.project });
    } else {
      // No cache entry — will be analyzed in the background.
      staleChats.push({ chat, staleProject: null });
    }
  }

  return { projects: sortProjects(projects), staleChats };
}

/**
 * BACKGROUND REVALIDATION — runs AFTER the response is sent via `after()`.
 *
 * Analyzes stale/new chats and upserts results into Supabase so the next
 * page visit is a full cache hit.
 */
export async function revalidateStaleProjects(
  accessToken: string,
  staleChats: ProjectsSnapshot["staleChats"]
): Promise<void> {
  if (staleChats.length === 0) return;

  for (let i = 0; i < staleChats.length; i += REVALIDATION_CONCURRENCY) {
    const batch = staleChats.slice(i, i + REVALIDATION_CONCURRENCY);

    await Promise.allSettled(
      batch.map(async ({ chat, staleProject }) => {
        try {
          await analyzeChatAndStore(accessToken, chat, staleProject);
        } catch (error) {
          if (error instanceof GraphAuthError) throw error;
          logErrorTrace("Background revalidation failed for chat", error, {
            chatId: chat.id,
            chatTopic: chat.topic?.trim(),
          });
        }
      })
    );
  }
}
