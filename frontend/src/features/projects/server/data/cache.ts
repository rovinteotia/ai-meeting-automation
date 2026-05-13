import "server-only";

// ---------------------------------------------------------------------------
// In-process runtime cache
// Deduplicates inflight background analysis for the same chat version.
// ---------------------------------------------------------------------------

import type { GraphChat, Project } from "@/features/projects/types/project.types";

type ProjectAnalysisCacheEntry = {
  expiresAt: number;
  promise: Promise<Project | null>;
};

const projectAnalysisRuntimeCache = new Map<string, ProjectAnalysisCacheEntry>();
const RUNTIME_CACHE_TTL_MS = 10 * 60 * 1000;

export function getProjectAnalysisCacheKey(chat: GraphChat): string {
  return `${chat.id}:${chat.lastUpdatedDateTime ?? "unknown"}`;
}

export function getCachedProjectAnalysis(cacheKey: string): Promise<Project | null> | null {
  const entry = projectAnalysisRuntimeCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    projectAnalysisRuntimeCache.delete(cacheKey);
    return null;
  }
  return entry.promise;
}

export function cacheProjectAnalysis(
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

