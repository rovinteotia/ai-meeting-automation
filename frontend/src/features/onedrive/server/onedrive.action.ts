"use server"

import { requireDashboardSession } from "@/features/auth/server/session";
import { listOneDriveFiles, getOneDriveFileContent } from "@/features/onedrive/server/onedrive.service";
import { APP_CONFIG } from "@/config/constants";

export async function getOneDriveFilesAction() {
  const session = await requireDashboardSession();
  
  try {
    const files = await listOneDriveFiles(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER);
    return { success: true, files };
  } catch (error) {
    console.error("Error fetching OneDrive files:", error);
    return { success: false, error: "Failed to fetch OneDrive files" };
  }
}

export async function getOneDriveFileContentAction(itemId: string) {
  const session = await requireDashboardSession();
  
  try {
    const content = await getOneDriveFileContent(session.accessToken, itemId);
    return { success: true, content };
  } catch (error) {
    console.error("Error fetching OneDrive file content:", error);
    return { success: false, error: "Failed to fetch file content" };
  }
}
