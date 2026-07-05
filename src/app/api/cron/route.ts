import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getCronSyncTargets } from "@/features/auth/server/cron-sync-users";
import { syncMonthlyTranscriptsToOneNote } from "@/features/meetings/server/monthly-sync-service";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function GET() {
  const headersList = await headers();
  const authHeader = headersList.get("Authorization");
  const vercelCronHeader = headersList.get("x-vercel-cron");

  // Allow cron secret OR a valid user session for manual triggering
  const isCronAuthed = process.env.NODE_ENV !== "production"
    || authHeader === `Bearer ${process.env.CRON_SECRET}`
    || vercelCronHeader === "1";
  const session = await getServerSession(authOptions);

  if (!isCronAuthed && !session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // If triggered by a user in the browser, we use their token
  if (session?.user?.email && session.accessToken) {
    try {
      await syncMonthlyTranscriptsToOneNote(session.accessToken, session.user.email);
      return NextResponse.json({ success: true, message: "Manual sync triggered successfully" });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
    }
  }

  const targets = await getCronSyncTargets();
  const results: Array<{ email: string; success: boolean; error?: string }> = [];

  for (const target of targets) {
    try {
      await syncMonthlyTranscriptsToOneNote(target.accessToken, target.email);
      results.push({ email: target.email, success: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "An unexpected error occurred";
      logErrorTrace(`Cron sync failed for ${target.email}`, error);
      results.push({ email: target.email, success: false, error: message });
    }
  }

  return NextResponse.json({
    success: true,
    message: "Cron triggered successfully",
    processedUsers: results.length,
    results,
  });
}
