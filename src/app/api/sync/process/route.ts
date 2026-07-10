import { NextResponse, after } from "next/server";
import { headers } from "next/headers";
import { claimNextPendingJobs } from "@/features/meetings/server/sync-queue";
import { getPendingJobCount } from "@/features/meetings/server/sync-queue-status";
import { processQueueJob } from "@/features/meetings/server/weekly-sync-queue-processor";
import { getCronSyncTargets } from "@/features/auth/server/cron-sync-users";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

export const maxDuration = 300; // Allow up to 5 minutes on Vercel Pro (or max Hobby duration)
const MAX_CHAIN_DEPTH = 50;
const BATCH_SIZE = 5;
const MAX_BUDGET_MS = 240_000; // 4 minutes of processing budget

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
    return NextResponse.json({
      success: true,
      message: "Chain terminated at max depth",
      chainDepth,
    });
  }

  const jobs = await claimNextPendingJobs(BATCH_SIZE);

  if (jobs.length === 0) {
    logWeeklySyncEvent("Sync chain completed — no pending jobs", { chainDepth });
    return NextResponse.json({
      success: true,
      message: "All pending sync jobs processed",
      chainDepth,
      processed: 0,
    });
  }

  const startTime = Date.now();
  const results: Array<{ jobId: number; pageTitle: string; status: string }> = [];

  for (const job of jobs) {
    if (Date.now() - startTime > MAX_BUDGET_MS) {
      logWeeklySyncEvent("Time budget exceeded, yielding remaining jobs", {
        chainDepth,
        jobId: job.id,
        elapsed: Date.now() - startTime,
      });
      break;
    }

    const target = await resolveAccessToken(job.user_email);
    if (!target) {
      results.push({ jobId: job.id, pageTitle: job.page_title, status: "skipped_no_token" });
      continue;
    }

    const result = await processQueueJob(target.accessToken, job);
    results.push({
      jobId: job.id,
      pageTitle: job.page_title,
      status: result.status,
    });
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
    const nextUrl = `${baseUrl}/api/sync/process`;

    after(fetch(nextUrl, {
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
    }));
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
  // 1. Try to get the actual host the request arrived on
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host");
  if (host) {
    const isLocal = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
    return `${isLocal ? "http" : "https"}://${host}`;
  }
  
  // 2. Fallbacks
  const appBaseUrl = process.env.APP_BASE_URL;
  if (appBaseUrl && !appBaseUrl.includes("localhost")) {
    return appBaseUrl.endsWith('/') ? appBaseUrl.slice(0, -1) : appBaseUrl;
  }
  const vercelUrl = process.env.VERCEL_URL;
  if (vercelUrl) {
    return `https://${vercelUrl}`;
  }
  const nextAuthUrl = process.env.NEXTAUTH_URL;
  if (nextAuthUrl) {
    return nextAuthUrl.endsWith('/') ? nextAuthUrl.slice(0, -1) : nextAuthUrl;
  }
  return "";
}

async function resolveAccessToken(userEmail: string): Promise<{ accessToken: string } | null> {
  try {
    const targets = await getCronSyncTargets();
    const target = targets.find((t) => t.email === userEmail);
    return target ? { accessToken: target.accessToken } : null;
  } catch {
    return null;
  }
}
