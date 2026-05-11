import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getOneDriveFilesAction } from "@/features/onedrive/server/onedrive.action";
import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";

export default async function OneDriveFolderPage() {
  return withDashboardSession(async () => {
    const result = await getOneDriveFilesAction();
    const files = result.success ? result.files : [];

    return <OneDriveFolderView files={files} />;
  });
}
