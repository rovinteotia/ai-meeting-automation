import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getFilterParams } from "@/features/meetings/lib/date-filters";
import {
  getMeetings,
  enrichMeetingsWithAnalyzedStatus,
} from "./meetings-service";
import connectToDatabase from "@/lib/mongodb/mongoose";
import MeetingTranscriptInsightModel from "@/server/models/MeetingTranscriptInsight";

type CalendarSearchParams = { [key: string]: string | undefined };

export async function getCalendarPageData(searchParams: Promise<CalendarSearchParams>) {
  const params = await searchParams;
  const filter = params.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  return withDashboardSession(async (session) => {
    await connectToDatabase();

    if (!session.user?.email) {
      throw new Error("User email is required");
    }

    const query: Record<string, unknown> = {
      user_email: session.user.email,
    };

    if (startFilter || endFilter) {
      query.start_time = {};
      if (startFilter) {
        (query.start_time as Record<string, unknown>).$gte = new Date(startFilter);
      }
      if (endFilter) {
        (query.start_time as Record<string, unknown>).$lte = new Date(endFilter);
      }
    }

    const [meetings, analyzedData] = await Promise.all([
      getMeetings(session.accessToken, startFilter, endFilter, order),
      MeetingTranscriptInsightModel.find(query)
        .select("join_url start_time analysis_status analysis_error")
        .lean(),
    ]);

    // Use a composite key (URL + StartTime) to distinguish instances of recurring meetings.
    const analysisByKey = new Map(
      ((analyzedData ?? []) as Array<{
        join_url: string;
        start_time: Date;
        analysis_status: "processing" | "completed" | "failed";
        analysis_error: string | null;
      }>).map((row) => [
        `${row.join_url}_${row.start_time.toISOString()}`,
        {
          status: row.analysis_status,
          error: row.analysis_error,
        },
      ])
    );

    const enrichedMeetings = enrichMeetingsWithAnalyzedStatus(meetings, analysisByKey);

    return {
      meetings: enrichedMeetings,
      description,
      firstName: (session.user?.name ?? "User").split(" ")[0],
      filter,
      start: params.start,
      end: params.end,
    };
  });
}
