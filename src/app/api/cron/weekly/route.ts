import { NextResponse } from "next/server";
import { headers } from "next/headers";
// import { createClient } from '@supabase/supabase-js';
const createClient = (...args: any[]) => ({ from: () => ({ upsert: () => ({}) }) } as any);
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getCronSyncTargets } from "@/features/auth/server/cron-sync-users";
import { planWeeklySyncWorkItems } from "@/features/meetings/server/sync-planner";
import { enqueueSyncJobs } from "@/features/meetings/server/sync-queue";
import { countStaleSyncJobs, resetStaleSyncJobs, getPendingJobCount } from "@/features/meetings/server/sync-queue-status";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { kickoffProcessingChain } from "@/features/meetings/server/sync-trigger";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

/**
 * GET /api/cron/weekly
 *
 * Production: Vercel calls this every Sunday at 17:30 UTC (11:00 PM IST).
 * Plans all pending sync work items, enqueues them, and kicks off the
 * background processing chain via /api/sync/process.
 *
 * Dev / Manual: Hit this while logged in to trigger a one-off weekly sync
 * for the current user.
 */
export async function GET() {
  const headersList = await headers();
  const authHeader = headersList.get("Authorization");
  const vercelCronHeader = headersList.get("x-vercel-cron");
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthed =
    process.env.NODE_ENV !== "production" ||
    (cronSecret !== undefined && authHeader === `Bearer ${cronSecret}`) ||
    vercelCronHeader === "1";

  if (isCronAuthed) {
    const staleThresholdMin = 15;
    const staleCount = await countStaleSyncJobs(staleThresholdMin);
    let resetCount = 0;
    if (staleCount > 0) {
      resetCount = await resetStaleSyncJobs(staleThresholdMin);
      logWeeklySyncEvent("Stale sync jobs reset", {
        staleCount,
        resetCount,
        staleThresholdMinutes: staleThresholdMin,
      });
    }


    const actions: string[] = [];
    if (resetCount > 0) actions.push(`reset ${resetCount} stale`);

    const forceSyncHeader = headersList.get("x-force-sync");
    const isSunday = new Date().getDay() === 0;
    if (isSunday || forceSyncHeader === "1") { // Allow forced testing via custom header or actual Sunday
      const targets = await getCronSyncTargets();
      const results: Array<{
        email: string;
        success: boolean;
        queueCount?: number;
        segmentsLabel?: string;
        error?: string;
      }> = [];

      let totalEnqueued = 0;

      for (const target of targets) {
        try {
          const { workItems, segmentsLabel } = await planWeeklySyncWorkItems(
            target.accessToken,
            target.email
          );

          if (workItems.length > 0) {
            const queueCount = await enqueueSyncJobs(workItems, target.email, target.accessToken);
            totalEnqueued += queueCount;

            results.push({
              email: target.email,
              success: true,
              queueCount,
              segmentsLabel,
            });

            await supabase.from('notifications').insert({
              title: 'Weekly Transcripts Sync Planned',
              message: `${queueCount} segment(s) enqueued for ${segmentsLabel || target.email}`
            });
          } else {
            results.push({
              email: target.email,
              success: true,
              queueCount: 0,
              segmentsLabel: segmentsLabel || "no segments due",
            });
          }
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : "Unexpected error";
          logErrorTrace(`Weekly cron planning failed for ${target.email}`, error);
          results.push({ email: target.email, success: false, error: message });
        }
      }

      if (totalEnqueued > 0) {
        actions.push(`enqueued ${totalEnqueued}`);
      }
    }

    const pendingCount = await getPendingJobCount();
    if (pendingCount > 0) {
      actions.push(`found ${pendingCount} pending`);
      await kickoffProcessingChain();
    }

    return NextResponse.json({
      success: true,
      message: `Daily cron heartbeat — no pending work items, chain healthy`,
      mode: "vercel-cron-heartbeat",
      actions,
      pendingJobs: pendingCount,
    });
  }

  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session.accessToken) {
    return NextResponse.json({ error: "No access token available" }, { status: 401 });
  }

  try {
    const { workItems, segmentsLabel } = await planWeeklySyncWorkItems(
      session.accessToken,
      session.user.email
    );

    if (workItems.length === 0) {
      return NextResponse.json({
        success: true,
        message: segmentsLabel
          ? `No pending segments due for ${segmentsLabel}`
          : "No completed business-week segments found",
        mode: "manual",
        queueCount: 0,
      });
    }

    const queueCount = await enqueueSyncJobs(workItems, session.user.email, session.accessToken);

    await kickoffProcessingChain();

    return NextResponse.json({
      success: true,
      message: `${queueCount} segment(s) enqueued for ${segmentsLabel}`,
      mode: "manual",
      queueCount,
      segmentsLabel,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    logErrorTrace("Manual weekly sync planning failed", err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

