import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { 
  listOneDriveFiles,
  listOneDriveRootFolders,
} from "./onedrive-service";
import { APP_CONFIG } from "@/shared/config/constants";
import {
  getSupportedOneDriveFolder,
} from "@/features/onedrive/lib/folders";
import { getLatestOneDriveSyncRun } from "@/features/onedrive/server/onedrive-sync-store";

export async function getOneDriveFolderPageData(folderParam?: string | string[]) {
  return withDashboardSession(async (session) => {
    const folderValue = Array.isArray(folderParam) ? folderParam[0] : folderParam;
    const selectedFolder = getSupportedOneDriveFolder(folderValue);

    const [rootFolders, selectedFiles, latestSyncRun] = await Promise.all([
      listOneDriveRootFolders(session.accessToken),
      selectedFolder
        ? listOneDriveFiles(session.accessToken, selectedFolder)
        : Promise.resolve([]),
      getLatestOneDriveSyncRun(session.user?.email ?? ""),
    ]);

    const folderByName = new Map(rootFolders.map((item) => [item.name, item]));

    return {
      selectedFolder,
      summaryFiles: selectedFolder === APP_CONFIG.ONEDRIVE_FOLDER ? selectedFiles : [],
      transcriptFiles: selectedFolder === APP_CONFIG.TRANSCRIPTS_FOLDER ? selectedFiles : [],
      taskFiles: selectedFolder === APP_CONFIG.TASKS_FOLDER ? selectedFiles : [],
      folderMetadata: {
        summaries: folderByName.get(APP_CONFIG.ONEDRIVE_FOLDER) ?? null,
        transcripts: folderByName.get(APP_CONFIG.TRANSCRIPTS_FOLDER) ?? null,
        tasks: folderByName.get(APP_CONFIG.TASKS_FOLDER) ?? null,
      },
      latestSyncRun,
    };
  });
}
