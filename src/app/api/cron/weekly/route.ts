import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createClient } from '@supabase/supabase-js';
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getCronSyncTargets } from "@/features/auth/server/cron-sync-users";
import { syncWeeklyTranscriptsToOneNote } from "@/features/meetings/server/weekly-sync-service";
import { logErrorTrace } from "@/shared/observability/error-trace";

// Single shared client for the cron run — no need to recreate per user
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

/**
 * GET /api/cron/weekly
 *
 * Production: Vercel calls this every Sunday at 17:30 UTC (11:00 PM IST).
 *   - Authenticated via CRON_SECRET header set by Vercel automatically.
 *   - Uses stored refresh tokens from Supabase (getCronSyncTargets).
 *   - No browser session needed — fully serverless.
 *
 * Dev / Manual: Hit this while logged in to trigger a one-off weekly sync
 *   using the active user's session token.
 *
 * Schedule: every Sunday 17:30 UTC = 23:00 IST
 * Processes: the Mon–Fri work week that just ended.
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

  // ── Vercel Cron production trigger — skip session entirely ───────────────
  // When running as a cron job, there's no user session. Go straight to targets.
  if (isCronAuthed) {
    const targets = await getCronSyncTargets();
    const results: Array<{
      email: string;
      success: boolean;
      weekLabel?: string;
      segments?: Awaited<ReturnType<typeof syncWeeklyTranscriptsToOneNote>>["segments"];
      error?: string;
    }> = [];

    for (const target of targets) {
      try {
        const result = await syncWeeklyTranscriptsToOneNote(target.accessToken, target.email);
        results.push({
          email: target.email,
          success: true,
          weekLabel: result.weekLabel,
          segments: result.segments,
        });

        await supabase.from('notifications').insert({
          title: 'Weekly Transcripts Processed',
          message: `Your ${result.weekLabel || 'week'} transcripts stored successfully in notebook`
        });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unexpected error";
        logErrorTrace(`Weekly cron sync failed for ${target.email}`, error);
        results.push({ email: target.email, success: false, error: message });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Weekly cron completed",
      mode: "vercel-cron",
      processedUsers: results.length,
      results,
    });
  }

  // ── Manual trigger (browser-logged-in user) ──────────────────────────────
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.accessToken) {
    try {
      const result = await syncWeeklyTranscriptsToOneNote(session.accessToken, session.user.email);
      return NextResponse.json({ ...result, mode: "manual" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unexpected error";
      logErrorTrace("Manual weekly sync failed", err);
      return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "No access token available" }, { status: 401 });
}
