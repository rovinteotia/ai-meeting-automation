import { NextResponse, after } from "next/server";
import { headers } from "next/headers";
import { claimNextPendingJobs, completeSyncJob, failSyncJob, retrySyncJob } from "@/features/meetings/server/sync-queue";
import { getPendingJobCount } from "@/features/meetings/server/sync-queue-status";
import { processQueueJob } from "@/features/meetings/server/weekly-sync-queue-processor";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

export const maxDuration = 60;
const MAX_CHAIN_DEPTH = 50;
const BATCH_SIZE = 2;
const MAX_BUDGET_MS = 45_000;

export async function POST() {
  const headersList = await headers();
  const authHeader = headersList.get("Authorization");
  const chainDepthStr = headersList.get("x-chain-depth") || "0";
  const baseUrl = getBaseUrl(headersList);

  const cronSecret = process.env.CRON_SECRET;
  const isAuthed =
    process.env.NODE_ENV !== "production" ||
    (cronSecret !== undefined && authHeader === `Bearer ${cronSecret}`);

  if (!isAuthed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chainDepth = parseInt(chainDepthStr, 10);
  if (chainDepth >= MAX_CHAIN_DEPTH) {
    logWeeklySyncEvent("Sync chain terminated at max depth", { chainDepth: MAX_CHAIN_DEPTH });
    return NextResponse.json({ success: true, message: "Chain terminated at max depth", chainDepth });
  }

  const jobs = await claimNextPendingJobs(BATCH_SIZE);

  if (jobs.length === 0) {
    logWeeklySyncEvent("Sync chain completed — no pending jobs", { chainDepth });
    return NextResponse.json({ success: true, message: "All pending sync jobs processed", chainDepth, processed: 0 });
  }

  const startTime = Date.now();
  const controller = new AbortController();
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      controller.abort(new DOMException("Internal safety timeout exceeded", "TimeoutError"));
      reject(new Error("Internal safety timeout exceeded"));
    }, MAX_BUDGET_MS);
  });

  let results: Array<{ jobId: string; pageTitle: string; status: string }> = [];

  try {
    results = await Promise.race([
      Promise.all(
        jobs.map(async (job) => {
          // Use the access token stored at enqueue time — no Supabase account lookup needed.
          if (!job.access_token) {
            await failSyncJob(job.id, "No access token was stored with this job. Re-trigger sync from the browser.");
            return { jobId: job.id, pageTitle: job.page_title, status: "failed_no_token" };
          }

          const result = await processQueueJob(job.access_token, job, controller.signal);
          return { jobId: job.id, pageTitle: job.page_title, status: result.status };
        })
      ),
      timeoutPromise
    ]);
  } catch (error) {
    logWeeklySyncEvent("Sync batch timeout or error", { error: error instanceof Error ? error.message : String(error) });
    // If we hit the internal timeout, we attempt to requeue the jobs so they can resume
    // from the cached progress next time.
    await Promise.all(
      jobs.map(async (job) => {
        const requeued = await retrySyncJob(job.id, "Internal safety timeout exceeded. The segment may contain too many meetings.");
        results.push({ jobId: job.id, pageTitle: job.page_title, status: requeued ? "timeout_requeued" : "timeout_failed" });
      })
    );
  }

  const remaining = await getPendingJobCount();

  logWeeklySyncEvent("Sync batch processed", {
    chainDepth,
    processed: jobs.length,
    remaining,
    elapsed: Date.now() - startTime,
    results,
  });

  if (remaining > 0 && baseUrl) {
    const nextDepth = chainDepth + 1;
    after(
      fetch(`${baseUrl}/api/sync/process`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cronSecret ?? ""}`,
          "x-chain-depth": String(nextDepth),
        },
      }).catch((error) => {
        logWeeklySyncEvent("Sync chain continuation failed", {
          error: error instanceof Error ? error.message : String(error),
          nextDepth,
        });
      })
    );
  }

  return NextResponse.json({
    success: true,
    message: `Processed ${results.length} job(s), ${remaining} remaining`,
    chainDepth,
    processed: results.length,
    remaining,
    results,
  });
}

function getBaseUrl(headersList: Headers): string {
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host");
  if (host) {
    const isLocal = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
    return `${isLocal ? "http" : "https"}://${host}`;
  }
  const appBaseUrl = process.env.APP_BASE_URL;
  if (appBaseUrl && !appBaseUrl.includes("localhost")) {
    return appBaseUrl.endsWith("/") ? appBaseUrl.slice(0, -1) : appBaseUrl;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const nextAuthUrl = process.env.NEXTAUTH_URL;
  if (nextAuthUrl) return nextAuthUrl.endsWith("/") ? nextAuthUrl.slice(0, -1) : nextAuthUrl;
  return "";
}
