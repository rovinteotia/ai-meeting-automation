"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { planWeeklySyncWorkItems } from "@/features/meetings/server/sync-planner";
import { enqueueSyncJobs } from "@/features/meetings/server/sync-queue";
import { kickoffProcessingChain } from "@/features/meetings/server/sync-trigger";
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
    const { workItems, segmentsLabel } = await planWeeklySyncWorkItems(
      session.accessToken,
      session.user.email
    );

    if (workItems.length === 0) {
      return {
        success: true,
        message: segmentsLabel
          ? `No pending segments due for ${segmentsLabel}`
          : "No completed business-week segments found",
        queueCount: 0,
        segmentsLabel,
      };
    }

    const queueCount = await enqueueSyncJobs(workItems, session.user.email, session.accessToken);
    const alreadyInQueue = workItems.length - queueCount;

    // Trigger the background processing chain so jobs don't sit pending forever
    await kickoffProcessingChain();

    const message =
      queueCount === workItems.length
        ? `Sync planned: ${queueCount} segment(s) enqueued for processing. ${segmentsLabel}`
        : queueCount === 0
          ? `Sync planned: 0 new segment(s) enqueued (${alreadyInQueue} already in queue).`
          : `Sync planned: ${queueCount} new segment(s) enqueued (${alreadyInQueue} already in queue).`;

    return {
      success: true,
      message,
      queueCount,
      segmentsLabel,
    };
  } catch (error: unknown) {
    logErrorTrace("Pending weekly sync planning failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred";
    return { success: false, error: message };
  }
}

export const triggerMonthlySyncAction = triggerPendingWeeklySyncAction;
