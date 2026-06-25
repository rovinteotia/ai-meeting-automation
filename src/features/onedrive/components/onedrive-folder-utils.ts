import type { OneDriveDriveItem as OneDriveItem } from "@/features/onedrive/types";

export function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "Not synced";

  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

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
