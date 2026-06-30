import type { OneDriveDriveItem as OneDriveItem } from "@/features/onedrive/types";

export {
  formatRelativeTime,
} from "@/shared/utils/format-relative-time";

export function getLatestFileDate(files: OneDriveItem[]): string | undefined {
  if (files.length === 0) return undefined;

  const dates = files
    .map((file) => file.lastModifiedDateTime)
    .filter(Boolean)
    .map((date) => new Date(date).getTime());

  if (dates.length === 0) return undefined;

  return new Date(Math.max(...dates)).toISOString();
}

export interface FolderMeta {
  id: string;
  name: string;
  lastModifiedDateTime: string;
  folder?: { childCount?: number };
}

export function getItemCount(files: OneDriveItem[], meta: FolderMeta | null): number {
  return files.length > 0
    ? files.filter((file) => file.name.endsWith(".md")).length
    : (meta?.folder?.childCount ?? 0);
}
