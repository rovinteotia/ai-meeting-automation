import { APP_CONFIG, ROUTES } from "@/shared/config/constants";

export const SUPPORTED_ONEDRIVE_FOLDERS = [
  APP_CONFIG.ONEDRIVE_FOLDER,
  APP_CONFIG.TRANSCRIPTS_FOLDER,
  APP_CONFIG.TASKS_FOLDER,
] as const;

export type SupportedOneDriveFolder = (typeof SUPPORTED_ONEDRIVE_FOLDERS)[number];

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

