import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getFilterParams } from "@/features/meetings/lib/date-filters";
import {
  getMeetings,
  enrichMeetingsWithAnalyzedStatus,
} from "./meetings-service";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";

type CalendarSearchParams = { [key: string]: string | undefined };

export async function getCalendarPageData(searchParams: Promise<CalendarSearchParams>) {
  const params = await searchParams;
  const filter = params.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  return withDashboardSession(async (session) => {
    let dbQuery = getSupabaseAdmin()
      .from("meeting_transcript_insights")
      .select("join_url, start_time, analysis_status, analysis_error");

    if (startFilter) {
      dbQuery = dbQuery.gte("start_time", startFilter);
    }
    if (endFilter) {
      dbQuery = dbQuery.lte("start_time", endFilter);
    }

    const [meetings, { data: analyzedData }] = await Promise.all([
      getMeetings(session.accessToken, startFilter, endFilter, order),
      dbQuery,
    ]);

    // Use a composite key (URL + StartTime) to distinguish instances of recurring meetings.
    const analysisByKey = new Map(
      (analyzedData ?? []).map(
        (row: {
          join_url: string;
          start_time: string;
          analysis_status: "processing" | "completed" | "failed";
          analysis_error: string | null;
        }) => [
          `${row.join_url}_${new Date(row.start_time).toISOString()}`,
          {
            status: row.analysis_status,
            error: row.analysis_error,
          },
        ]
      )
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
