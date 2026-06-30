import "server-only";

import {
  assertGraphAuth,
  fetchGraphWithRetry,
  throwGraphApiFailure,
} from "@/server/clients/graph-client";
import { throwIfOneNoteForbidden } from "@/features/onenote/server/onenote-mappers";
import {
  cacheOneNoteValue,
  getCachedOneNoteValue,
} from "@/features/onenote/server/onenote-runtime-cache";
import { getOneNoteCacheKey } from "@/features/onenote/server/onenote-mappers";

export async function assertOneNoteResponse(res: Response, context: string, action: string): Promise<void> {
  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);
  if (!res.ok) {
    await throwGraphApiFailure(context, res, action);
  }
}

type CacheScope = "notebooks" | "notebook" | "sections" | "pages" | "page-content";

export async function getCachedOrFetch<T>(
  cacheType: CacheScope,
  accessToken: string,
  id: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const cacheKey = getOneNoteCacheKey(cacheType, accessToken, id);
  const cachedValue = getCachedOneNoteValue<T>(cacheKey);
  if (cachedValue) return cachedValue;
  return cacheOneNoteValue(cacheKey, fetcher());
}

export function oneNoteGetInit(accessToken: string, accept: string): RequestInit {
  return {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: accept },
    cache: "no-store" as const,
  };
}
