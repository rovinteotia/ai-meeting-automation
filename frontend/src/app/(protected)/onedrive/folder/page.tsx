import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { 
  listOneDriveFiles, 
  getOneDriveFolder 
} from "@/features/onedrive/server/onedrive.service";
import { requireDashboardSession } from "@/features/auth/server/session";
import { APP_CONFIG } from "@/config/constants";

interface OneDriveFolderPageProps {
  searchParams: Promise<{ folder?: string }>;
}

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  return withDashboardSession(async () => {
    const { folder } = await searchParams;
    const session = await requireDashboardSession();

    const [
      summaryFiles, 
      transcriptFiles, 
      taskFiles,
      summaryMeta,
      transcriptMeta,
      taskMeta
    ] = await Promise.all([
      listOneDriveFiles(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
      listOneDriveFiles(session.accessToken, APP_CONFIG.TASKS_FOLDER),
      getOneDriveFolder(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      getOneDriveFolder(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
      getOneDriveFolder(session.accessToken, APP_CONFIG.TASKS_FOLDER),
    ]);

    return (
      <OneDriveFolderView 
        summaryFiles={summaryFiles} 
        transcriptFiles={transcriptFiles} 
        taskFiles={taskFiles}
        folderMetadata={{
          summaries: summaryMeta,
          transcripts: transcriptMeta,
          tasks: taskMeta
        }}
      />
    );
  });
}
