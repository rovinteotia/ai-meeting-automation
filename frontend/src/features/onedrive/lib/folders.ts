import { APP_CONFIG, ROUTES } from "@/shared/config/constants";
import type { OneDriveDriveItem } from "@/features/onedrive/types";

export const SUPPORTED_ONEDRIVE_FOLDERS = [
  APP_CONFIG.ONEDRIVE_FOLDER,
  APP_CONFIG.TRANSCRIPTS_FOLDER,
  APP_CONFIG.TASKS_FOLDER,
] as const;

export type SupportedOneDriveFolder = (typeof SUPPORTED_ONEDRIVE_FOLDERS)[number];

export const ONEDRIVE_FOLDER_COPY = {
  [APP_CONFIG.ONEDRIVE_FOLDER]: {
    title: APP_CONFIG.ONEDRIVE_FOLDER,
    description: `${APP_CONFIG.ONEDRIVE_FOLDER} files stored in OneDrive`,
    searchPlaceholder: "Search in summaries...",
    emptyTitle: "No meeting summaries found.",
  },
  [APP_CONFIG.TRANSCRIPTS_FOLDER]: {
    title: APP_CONFIG.TRANSCRIPTS_FOLDER,
    description: "Raw meeting transcripts synced from Microsoft Teams",
    searchPlaceholder: "Search in transcripts...",
    emptyTitle: "No transcripts found.",
    emptyDescription:
      "Transcripts are saved automatically when you analyze a meeting.",
    emptyNote:
      "For past meetings, click Sync Transcripts - but note Teams only keeps transcript data for a limited time.",
  },
  [APP_CONFIG.TASKS_FOLDER]: {
    title: "Tasks Archive",
    description: "Individual action items archived for long-term tracking",
    searchPlaceholder: "Search in tasks...",
    emptyTitle: "No archived tasks found.",
  },
} as const satisfies Record<
  SupportedOneDriveFolder,
  {
    title: string;
    description: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyDescription?: string;
    emptyNote?: string;
  }
>;

export function isSupportedOneDriveFolder(
  value: string | undefined
): value is SupportedOneDriveFolder {
  return SUPPORTED_ONEDRIVE_FOLDERS.includes(value as SupportedOneDriveFolder);
}

export function getSupportedOneDriveFolder(
  value: string | undefined
): SupportedOneDriveFolder | null {
  return isSupportedOneDriveFolder(value) ? value : null;
}

export function buildOneDriveFolderHref(folder?: SupportedOneDriveFolder): string {
  return folder
    ? `${ROUTES.ONEDRIVE_FOLDER}?folder=${encodeURIComponent(folder)}`
    : ROUTES.ONEDRIVE_FOLDER;
}

export function getOneDriveFilesForFolder(
  folder: SupportedOneDriveFolder,
  filesByFolder: Record<SupportedOneDriveFolder, OneDriveDriveItem[]>
): OneDriveDriveItem[] {
  return filesByFolder[folder];
}
