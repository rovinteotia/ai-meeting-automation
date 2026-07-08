import "server-only";

type TitleOverride = {
  title: string;
  expiresAt: number;
};

const OVERRIDE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// In-memory map to store authoritative page titles immediately after creation.
// This prevents the UI from showing "Untitled page" while the OneNote backend
// search indexer catches up (which can take a few minutes).
const authoritativePageTitles = new Map<string, TitleOverride>();

export function setAuthoritativePageTitle(pageId: string, title: string): void {
  authoritativePageTitles.set(pageId, {
    title,
    expiresAt: Date.now() + OVERRIDE_TTL_MS,
  });
}

export function getAuthoritativePageTitle(pageId: string): string | null {
  const override = authoritativePageTitles.get(pageId);
  if (!override) {
    return null;
  }

  if (override.expiresAt <= Date.now()) {
    authoritativePageTitles.delete(pageId);
    return null;
  }

  return override.title;
}

export function clearAuthoritativePageTitles(): void {
  authoritativePageTitles.clear();
}
