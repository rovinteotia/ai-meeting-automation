import { NextResponse, after } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import { countStaleSyncJobs, resetStaleSyncJobs } from "@/features/meetings/server/sync-queue";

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

  const staleCount = await countStaleSyncJobs(30);
  if (staleCount > 0) {
    await resetStaleSyncJobs(30);
    logWeeklySyncEvent("Kickstart reset stale sync jobs", { staleCount });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }

  const baseUrl = process.env.APP_BASE_URL || process.env.NEXTAUTH_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null)
    || `http://localhost:${process.env.PORT ?? 3000}`;

  const processUrl = `${baseUrl}/api/sync/process`;

  after(fetch(processUrl, {
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      "x-chain-depth": "0",
    },
  })
    .then((res) => {
      if (!res.ok) {
        console.error(`[kickstart] Failed to trigger sync process. URL: ${processUrl}, Status: ${res.status}`);
      } else {
        console.log(`[kickstart] Successfully triggered sync process. URL: ${processUrl}`);
      }
    })
    .catch((error) => {
      console.error(`[kickstart] Network error triggering sync process at ${processUrl}:`, error);
      logWeeklySyncEvent("Sync kickstart fetch failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }));

  return NextResponse.json({
    success: true,
    message: "Sync processing chain initiated",
  });
}
