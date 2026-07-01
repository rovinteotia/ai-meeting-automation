import { NextResponse } from "next/server";
import { headers } from "next/headers";

export async function GET(req: Request) {
  const headersList = await headers();
  if (
    process.env.NODE_ENV === "production" &&
    headersList.get("Authorization") !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // TODO: Fetch users and their recent meetings (last 7 days / 30 days depending on cron schedule)
  // For each user, summarize transcripts and save to OneNote "Weekly" or "Monthly" section.
  
  return NextResponse.json({ success: true, message: "Cron triggered successfully" });
}
