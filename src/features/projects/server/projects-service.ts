import "server-only";

import type { GraphChat, Project, ProjectCacheRow as CacheRow } from "@/features/projects/types";
import {
  aggregateProjects,
  isProjectMatch,
} from "@/features/projects/lib/project-aggregator";
import {
  getChatById,
  getGroupChats,
} from "@/features/projects/server/graph/service";
import {
  getBatchStoredProjectInsights,
  getStoredProjectInsight,
} from "@/features/projects/server/data/store";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { GraphAuthError } from "@/server/clients/graph-client";

import { resolveFromBatchCache, resolveFromStoredRow } from "./projects-cache-resolver";
import { analyzeChatAndStore } from "./projects-analyzer";

const REVALIDATION_CONCURRENCY = 3;

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return (b.lastUpdatedDateTime ?? "").localeCompare(a.lastUpdatedDateTime ?? "");
  });
}

function aggregateAndSortProjects(projects: Project[]): Project[] {
  return sortProjects(aggregateProjects(projects));
}

export type ProjectsSnapshot = {
  projects: Project[];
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

export async function getProjectsSnapshot(accessToken: string): Promise<ProjectsSnapshot> {
  const chats = await getGroupChats(accessToken);
  if (chats.length === 0) return { projects: [], staleChats: [] };

  const batchCache = await getBatchStoredProjectInsights(chats.map((c) => c.id));

  const projects: Project[] = [];
  const staleChats: ProjectsSnapshot["staleChats"] = [];

  for (const chat of chats) {
    const resolution = resolveFromBatchCache(chat, batchCache as Map<string, CacheRow>);

    if (resolution.kind === "fresh") {
      projects.push(resolution.project);
    } else if (resolution.kind === "stale") {
      projects.push(resolution.project);
      staleChats.push({ chat, staleProject: resolution.project });
    } else {
      staleChats.push({ chat, staleProject: null });
    }
  }

  return { projects: aggregateAndSortProjects(projects), staleChats };
}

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
