import "server-only";

import type { GraphChat, Project, ProjectCacheRow as CacheRow, ProjectCacheResolution as CacheResolution } from "@/features/projects/types";
import {
  aggregateProjects,
  isProjectMatch,
} from "@/features/projects/lib/project-aggregator";
import { normalizeStoredProject } from "@/features/projects/lib/project-normalizer";
import { PROJECT_ANALYSIS_VERSION } from "@/shared/config/schema-versions";
import {
  analyzeChatAsProject,
} from "@/features/projects/server/ai/classifier.service";
import {
  cacheProjectAnalysis,
  getCachedProjectAnalysis,
  getProjectAnalysisCacheKey,
} from "@/features/projects/server/data/cache";
import {
  getChatById,
  getChatMembers,
  getChatMessageSnippets,
  getGroupChats,
} from "@/features/projects/server/graph/service";
import { resolveProjectKnowledgeContext } from "@/features/projects/server/analysis/knowledge.service";
import {
  getParticipantNames,
  getMemberRolePriority,
  getProjectManagerName,
  labelProjectManager,
} from "@/features/projects/server/graph/participants";
import {
  getBatchStoredProjectInsights,
  getStoredProjectInsight,
  storeProjectInsight,
} from "@/features/projects/server/data/store";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { GraphAuthError } from "@/server/clients/graph-client";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * How many stale chats are reanalyzed concurrently in the background job.
 * Higher than the old sync value is safe here because the background job runs
 * after the HTTP response has already been sent.
 */
const REVALIDATION_CONCURRENCY = 3;

/** Keep in sync with the project-store constant. */
const ANALYSIS_VERSION = PROJECT_ANALYSIS_VERSION;

// ---------------------------------------------------------------------------
// Batch cache resolution
// ---------------------------------------------------------------------------
function resolveFromBatchCache(
  chat: GraphChat,
  batchCache: Map<string, CacheRow>
): CacheResolution {
  const row = batchCache.get(chat.id);
  if (!row) return { kind: "miss" };
  if (row.analysis_version !== ANALYSIS_VERSION) {
    return { kind: "stale", project: row.project_json };
  }

  const isFresh = row.chat_last_updated_at === (chat.lastUpdatedDateTime ?? null);
  return isFresh
    ? { kind: "fresh", project: row.project_json }
    : { kind: "stale", project: row.project_json };
}

function resolveFromStoredRow(
  chat: GraphChat,
  row: CacheRow | null
): CacheResolution {
  if (!row) {
    return { kind: "miss" };
  }
  if (row.analysis_version !== ANALYSIS_VERSION) {
    return { kind: "stale", project: row.project_json };
  }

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
  // Fetch messages and members first so we can use message contents for better knowledge matching.
  const [messages, members] = await Promise.all([
    getChatMessageSnippets(accessToken, chat.id),
    getChatMembers(accessToken, chat.id),
  ]);

  const knowledgeContext = await resolveProjectKnowledgeContext({
    chatTopic,
    messageContents: messages.map((m) => m.content),
  });

  const eligibleOwners = members
    .filter((m) => getMemberRolePriority(m) > 0)
    .map((m) => m.displayName?.trim())
    .filter((name): name is string => Boolean(name));

  const project = await analyzeChatAsProject(
    {
      chatId: chat.id,
      chatTopic,
      createdDateTime: chat.createdDateTime,
      lastUpdatedDateTime: chat.lastUpdatedDateTime,
      webUrl: chat.webUrl,
      messages,
      participantNames: getParticipantNames(members, messages),
      eligibleOwners,
    },
    knowledgeContext
  );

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

function aggregateAndSortProjects(projects: Project[]): Project[] {
  return sortProjects(aggregateProjects(projects));
}

// ---------------------------------------------------------------------------
// Public API â€” two-phase stale-while-revalidate
// ---------------------------------------------------------------------------

export type ProjectsSnapshot = {
  /** Projects ready to render immediately (fresh or stale-cached). */
  projects: Project[];
  /** Chats whose cache entries are stale or missing â€” must be revalidated. */
  staleChats: Array<{ chat: GraphChat; staleProject: Project | null }>;
};

export async function getProjectDetailsSnapshot(
  accessToken: string,
  projectId: string
): Promise<Project | null> {
  const chat =
    (await getChatById(accessToken, projectId)) ??
    (await getGroupChats(accessToken)).find((candidate) => candidate.id === projectId) ??
    null;

  if (!chat) {
    return null;
  }

  const row = await getStoredProjectInsight(chat.id);
  const resolution = resolveFromStoredRow(chat, row);

  if (resolution.kind === "fresh" || resolution.kind === "stale") {
    return resolution.project;
  }

  return analyzeChatAndStore(accessToken, chat, null);
}

export async function getCachedProjectDetails(projectId: string): Promise<Project | null> {
  const row = await getStoredProjectInsight(projectId);
  return row?.project_json ?? null;
}

export async function getProjectAggregateDetailsSnapshot(
  accessToken: string,
  projectId: string
): Promise<ProjectsSnapshot & { project: Project | null }> {
  const { projects, staleChats } = await getProjectsSnapshot(accessToken);
  const project = projects.find((candidate) => isProjectMatch(candidate, projectId)) ?? null;

  return { project, projects, staleChats };
}

export async function revalidateProjectDetails(
  accessToken: string,
  projectId: string,
  staleProject: Project | null
): Promise<void> {
  const chat = await getChatById(accessToken, projectId);

  if (!chat) {
    return;
  }

  const resolution = resolveFromStoredRow(chat, await getStoredProjectInsight(chat.id));
  if (resolution.kind === "fresh") {
    return;
  }

  await analyzeChatAndStore(
    accessToken,
    chat,
    resolution.kind === "stale" ? resolution.project : staleProject
  );
}

/**
 * FAST PATH â€” runs during the HTTP request, blocks the response.
 *
 * Returns every project currently in Supabase cache (fresh + stale) plus
 * a list of chats that need background reanalysis.
 *
 * Typical latency: 300â€“600ms (one Graph chats page + one Supabase batch query).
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
      // Perfect cache hit â€” serve instantly, no revalidation needed.
      projects.push(resolution.project);
    } else if (resolution.kind === "stale") {
      // Serve stale data now; schedule reanalysis for next-request freshness.
      projects.push(resolution.project);
      staleChats.push({ chat, staleProject: resolution.project });
    } else {
      // No cache entry â€” will be analyzed in the background.
      staleChats.push({ chat, staleProject: null });
    }
  }

  return { projects: aggregateAndSortProjects(projects), staleChats };
}

/**
 * BACKGROUND REVALIDATION â€” runs AFTER the response is sent via `after()`.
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
