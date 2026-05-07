import "server-only";

import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { getMeetings } from "@/features/meetings/server/meetings.service";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";

const ONE_WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

export async function getDashboardPageData() {
  return withDashboardSession(async (session) => {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);
    const supabase = getSupabaseAdmin();

    const [
      upcomingMeetings,
      { count: actionItemsCount },
      { count: riskAnalysisCount },
      { data: riskAnalysisData }
    ] = await Promise.all([
      getMeetings(
        session.accessToken,
        now.toISOString(),
        nextWeek.toISOString(),
        "start/dateTime asc"
      ),
      supabase.from("meeting_action_items").select("*", { count: "exact", head: true }),
      supabase.from("meeting_risk_analysis").select("*", { count: "exact", head: true }),
      supabase.from("meeting_risk_analysis").select("severity")
    ]);

    const severityCounts = {
      High: 0,
      Medium: 0,
      Low: 0
    };

    riskAnalysisData?.forEach((risk) => {
      const severity = risk.severity as keyof typeof severityCounts;
      if (severityCounts[severity] !== undefined) {
        severityCounts[severity]++;
      }
    });

    return {
      userName: session.user?.name ?? "there",
      upcomingCount: upcomingMeetings.length,
      upcomingMeetings: upcomingMeetings.slice(0, 5),
      actionItemsCount: actionItemsCount ?? 0,
      riskAnalysisCount: riskAnalysisCount ?? 0,
      riskSeverityDistribution: Object.entries(severityCounts).map(([name, value]) => ({ name, value })),
    };
  });
}
