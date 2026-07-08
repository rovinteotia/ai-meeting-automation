"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { syncWeeklyTranscriptsToOneNote } from "@/features/meetings/server/weekly-sync-service";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function triggerPendingWeeklySyncAction() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return { success: false, error: "Not authenticated or missing email" };
  }
  
  if (!session.accessToken) {
    return { success: false, error: "Missing Graph API access token" };
  }

  try {
    const result = await syncWeeklyTranscriptsToOneNote(session.accessToken, session.user.email);
    return result;
  } catch (error: unknown) {
    logErrorTrace("Pending weekly sync failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred";
    return { success: false, error: message };
  }
}

export const triggerMonthlySyncAction = triggerPendingWeeklySyncAction;
