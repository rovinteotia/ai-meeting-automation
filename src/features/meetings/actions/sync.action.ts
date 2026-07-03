"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { syncMonthlyTranscriptsToOneNote } from "@/features/meetings/server/monthly-sync-service";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function triggerMonthlySyncAction() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return { success: false, error: "Not authenticated or missing email" };
  }
  
  if (!session.accessToken) {
    return { success: false, error: "Missing Graph API access token" };
  }

  try {
    const result = await syncMonthlyTranscriptsToOneNote(session.accessToken, session.user.email);
    return result;
  } catch (error: unknown) {
    logErrorTrace("Monthly sync failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred";
    return { success: false, error: message };
  }
}
