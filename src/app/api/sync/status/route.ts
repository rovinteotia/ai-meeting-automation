import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getSyncStatus, getRecentFailedJobs } from "@/features/meetings/server/sync-queue-status";

/**
 * GET /api/sync/status
 *
 * Returns the current sync job status for the authenticated user.
 * Used by the UI to show progress of the async sync pipeline.
 */
export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await getSyncStatus(session.user.email);
  const failedJobs = summary.failed > 0
    ? await getRecentFailedJobs(session.user.email)
    : [];

  const inProgress = summary.pending > 0 || summary.processing > 0;
  const isRunning = summary.processing > 0;
  const isComplete = !inProgress && summary.total > 0;

  return NextResponse.json({
    ...summary,
    isRunning,
    isComplete,
    failedJobs,
    hasActiveJobs: inProgress,
  });
}
