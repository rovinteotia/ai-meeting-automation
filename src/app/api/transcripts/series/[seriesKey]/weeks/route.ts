import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getWeeklyTranscriptSummaries } from "@/features/meetings/server/weekly-transcript-store";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function GET(
  request: Request,
  props: { params: Promise<{ seriesKey: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const params = await props.params;
    const weeks = await getWeeklyTranscriptSummaries(session.user.email, params.seriesKey);

    const mapped = weeks.map((w) => ({
      id: w.id,
      title: w.page_title,
      webUrl: null,
      clientUrl: null,
      createdDateTime: w.created_at,
      lastModifiedDateTime: w.updated_at,
    }));

    return NextResponse.json({ pages: mapped });
  } catch (error) {
    logErrorTrace("Failed to fetch transcript weeks", error);
    return NextResponse.json({ error: "Failed to fetch transcript weeks" }, { status: 500 });
  }
}
