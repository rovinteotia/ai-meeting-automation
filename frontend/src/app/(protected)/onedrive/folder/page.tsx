import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { 
  listOneDriveFiles,
  listOneDriveRootFolders,
} from "@/features/onedrive/server/onedrive.service";
import { APP_CONFIG } from "@/config/constants";

interface OneDriveFolderPageProps {
  searchParams: Promise<{ folder?: string }>;
}

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  return withDashboardSession(async (session) => {
    const { folder } = await searchParams;
    const selectedFolder = getSupportedFolder(folder);

    const [rootFolders, selectedFiles] = await Promise.all([
      listOneDriveRootFolders(session.accessToken),
      selectedFolder
        ? listOneDriveFiles(session.accessToken, selectedFolder)
        : Promise.resolve([]),
    ]);

    const folderByName = new Map(rootFolders.map((item) => [item.name, item]));

    return (
      <OneDriveFolderView 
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

function getSupportedFolder(folder: string | undefined): string | null {
  if (
    folder === APP_CONFIG.ONEDRIVE_FOLDER ||
    folder === APP_CONFIG.TRANSCRIPTS_FOLDER ||
    folder === APP_CONFIG.TASKS_FOLDER
  ) {
    return folder;
  }

  return null;
}
