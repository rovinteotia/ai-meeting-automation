import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { listOneDriveFiles } from "@/features/onedrive/server/onedrive.service";
import { requireDashboardSession } from "@/features/auth/server/session";
import { APP_CONFIG } from "@/config/constants";



interface OneDriveFolderPageProps {
  searchParams: Promise<{ folder?: string }>;
}

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  return withDashboardSession(async () => {
    const { folder } = await searchParams;
    const session = await requireDashboardSession();

    // Serve files from the correct OneDrive folder based on the URL param
    const folderName = folder === "Transcripts" ? APP_CONFIG.TRANSCRIPTS_FOLDER : APP_CONFIG.ONEDRIVE_FOLDER;
    const files = await listOneDriveFiles(session.accessToken, folderName);

    return <OneDriveFolderView files={files} />;
  });
}
