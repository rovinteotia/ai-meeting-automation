export function getEffectiveUpdatedAt({
  createdDateTime,
  lastModifiedDateTime,
}: {
  createdDateTime: string | null;
  lastModifiedDateTime: string | null;
}): string | null {
  const createdAt = createdDateTime ? new Date(createdDateTime).getTime() : 0;
  const modifiedAt = lastModifiedDateTime
    ? new Date(lastModifiedDateTime).getTime()
    : 0;

  if (!createdAt && !modifiedAt) {
    return null;
  }

  return new Date(Math.max(createdAt, modifiedAt)).toISOString();
}

export function formatRelativeTime(
  dateString: string | null,
  now: number | undefined = undefined,
  fallback = "Recently"
): string {
  if (!dateString) {
    return fallback;
  }

  const date = new Date(dateString);
  const timestamp = now ?? Date.now();
  const diffInSeconds = Math.floor((timestamp - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
