import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { syncMonthlyTranscriptsToOneNote } from "@/features/meetings/server/monthly-sync-service";

export async function GET(req: Request) {
  const headersList = await headers();
  const authHeader = headersList.get("Authorization");

  // Allow cron secret OR a valid user session for manual triggering
  const isCronAuthed = process.env.NODE_ENV !== "production" || authHeader === `Bearer ${process.env.CRON_SECRET}`;
  const session = await getServerSession(authOptions);

  if (!isCronAuthed && !session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // If triggered by a user in the browser, we use their token
  if (session?.user?.email && session.accessToken) {
    try {
      await syncMonthlyTranscriptsToOneNote(session.accessToken, session.user.email);
      return NextResponse.json({ success: true, message: "Manual sync triggered successfully" });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
  }

  // TODO for fully background cron: Fetch users from DB, refresh their tokens, and call syncMonthlyTranscriptsToOneNote
  
  return NextResponse.json({ success: true, message: "Cron triggered successfully (no active user session provided)" });
}
