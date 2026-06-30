export {
  formatRelativeTime,
} from "@/shared/utils/format-relative-time";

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

  if (!createdAt && !modifiedAt) return null;

  return new Date(Math.max(createdAt, modifiedAt)).toISOString();
}
