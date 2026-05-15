import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { 
  listOneDriveFiles,
  listOneDriveRootFolders,
} from "@/features/onedrive/server/onedrive.service";
import { APP_CONFIG } from "@/shared/config/constants";
import {
  getSupportedOneDriveFolder,
} from "@/features/onedrive/lib/folders";

type OneDriveFolderPageProps = {
  searchParams: Promise<{ folder?: string | string[] }>;
};

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  return withDashboardSession(async (session) => {
    const { folder } = await searchParams;
    const folderValue = Array.isArray(folder) ? folder[0] : folder;
    const selectedFolder = getSupportedOneDriveFolder(folderValue);

    const [rootFolders, selectedFiles] = await Promise.all([
      listOneDriveRootFolders(session.accessToken),
      selectedFolder
        ? listOneDriveFiles(session.accessToken, selectedFolder)
        : Promise.resolve([]),
    ]);

    const folderByName = new Map(rootFolders.map((item) => [item.name, item]));

    return (
      <OneDriveFolderView 
        selectedFolder={selectedFolder}
        summaryFiles={selectedFolder === APP_CONFIG.ONEDRIVE_FOLDER ? selectedFiles : []}
        transcriptFiles={selectedFolder === APP_CONFIG.TRANSCRIPTS_FOLDER ? selectedFiles : []}
        taskFiles={selectedFolder === APP_CONFIG.TASKS_FOLDER ? selectedFiles : []}
        folderMetadata={{
          summaries: folderByName.get(APP_CONFIG.ONEDRIVE_FOLDER) ?? null,
          transcripts: folderByName.get(APP_CONFIG.TRANSCRIPTS_FOLDER) ?? null,
          tasks: folderByName.get(APP_CONFIG.TASKS_FOLDER) ?? null,
        }}
      />
    );
  });
}

