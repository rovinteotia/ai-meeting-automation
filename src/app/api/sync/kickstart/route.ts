import { NextResponse, after } from "next/server";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { countStaleSyncJobs, resetStaleSyncJobs } from "@/features/meetings/server/sync-queue-status";
import { resetStuckWeeklySummaries } from "@/features/meetings/server/weekly-transcript-store";

/**
 * POST /api/sync/kickstart
 *
 * Lightweight endpoint that triggers the sync processing chain.
 * Authenticated via the user's browser session.
 * The actual processing runs in the background via self-chaining calls.
 */
export async function POST() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const staleCount = await countStaleSyncJobs(2);
  if (staleCount > 0) {
    await resetStaleSyncJobs(2);
    logWeeklySyncEvent("Kickstart reset stale sync jobs", { staleCount });
  }

  // Reset any weekly summaries stuck in no_transcripts/placeholder so the
  // circuit breaker doesn't block them from being retried on manual syncs.
  const unblocked = await resetStuckWeeklySummaries(session.user.email);
  if (unblocked > 0) {
    logWeeklySyncEvent("Kickstart unblocked stuck weekly summaries", { unblocked, userEmail: session.user.email });
  }

  const cronSecret = process.env.CRON_SECRET;
  const isLocal = process.env.NODE_ENV !== "production";
  if (!cronSecret && !isLocal) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }

  const headersList = await headers();
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host");
  let baseUrl = "";
  if (host) {
    const isLocal = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
    baseUrl = `${isLocal ? "http" : "https"}://${host}`;
  } else {
    baseUrl = process.env.APP_BASE_URL && !process.env.APP_BASE_URL.includes("localhost")
      ? process.env.APP_BASE_URL.endsWith('/') ? process.env.APP_BASE_URL.slice(0, -1) : process.env.APP_BASE_URL
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.NEXTAUTH_URL && !process.env.NEXTAUTH_URL.includes("localhost")
          ? process.env.NEXTAUTH_URL.endsWith('/') ? process.env.NEXTAUTH_URL.slice(0, -1) : process.env.NEXTAUTH_URL
          : `http://localhost:${process.env.PORT ?? 3000}`;
  }

  const processUrl = `${baseUrl}/api/sync/process`;

  after(fetch(processUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cronSecret || ""}`,
      "x-chain-depth": "0",
    },
  })
    .then((res) => {
      if (!res.ok) {
        logWeeklySyncEvent("Sync kickstart fetch failed", {
          error: `Failed to trigger sync process. Status: ${res.status}`,
        });
      }
    })
    .catch((error) => {
      logWeeklySyncEvent("Sync kickstart fetch failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }));

  return NextResponse.json({
    success: true,
    message: "Sync processing chain initiated",
  });
}
