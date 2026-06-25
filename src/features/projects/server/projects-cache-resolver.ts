import type { GraphChat, Project, ProjectCacheRow as CacheRow, ProjectCacheResolution as CacheResolution } from "@/features/projects/types";
import { PROJECT_ANALYSIS_VERSION } from "@/shared/config/schema-versions";

const ANALYSIS_VERSION = PROJECT_ANALYSIS_VERSION;

export function resolveFromBatchCache(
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

export function resolveFromStoredRow(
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
