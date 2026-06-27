import "server-only";

type RuntimeCacheEntry<T> = {
  expiresAt: number;
  promise: Promise<T>;
};

const ONENOTE_RUNTIME_CACHE_TTL_MS = 10 * 1000; // 10 seconds

const oneNoteRuntimeCache = new Map<string, RuntimeCacheEntry<unknown>>();

export function getCachedOneNoteValue<T>(cacheKey: string): Promise<T> | null {
  const entry = oneNoteRuntimeCache.get(cacheKey);

  if (!entry) {
    return null;
  }

  if (entry.expiresAt <= Date.now()) {
    oneNoteRuntimeCache.delete(cacheKey);
    return null;
  }

  return entry.promise as Promise<T>;
}

export function cacheOneNoteValue<T>(
  cacheKey: string,
  promise: Promise<T>
): Promise<T> {
  oneNoteRuntimeCache.set(cacheKey, {
    expiresAt: Date.now() + ONENOTE_RUNTIME_CACHE_TTL_MS,
    promise,
  });

  void promise.catch(() => {
    oneNoteRuntimeCache.delete(cacheKey);
  });

  return promise;
}

export function invalidateOneNoteCache(cacheKey: string): void {
  oneNoteRuntimeCache.delete(cacheKey);
}

export function clearOneNoteRuntimeCache(): void {
  oneNoteRuntimeCache.clear();
}
