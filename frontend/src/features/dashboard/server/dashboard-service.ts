import "server-only";

import type {
  UpcomingMeeting,
  DetailedRisk,
  FailedAnalysis,
  RiskSummary,
  ActionItemsSummary,
  AnalysedMeetingsSummary,
} from "@/features/dashboard/types";
import {
  GraphCalendarEvent,
  RawDetailedRiskRow,
  mapGraphMeeting,
  getEmptyRiskCounts,
  mapDetailedRiskRow,
  getActionItemStatus,
} from "@/features/dashboard/lib/dashboard-utils";
import type { Session } from "next-auth";
import { getMeetings } from "@/features/meetings/server/meetings-service";
import { getActiveTasks } from "@/features/tasks/server/tasks-service";
import { API } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_IN_MS = 7 * ONE_DAY_IN_MS;
const DASHBOARD_LIST_LIMIT = 12;

interface GraphResponse<T> {
  value?: T[];
}

interface RawAnalysedMeetingRow {
  id: number;
  subject: string;
  start_time: string;
  created_at: string;
}

interface RawFailedAnalysisRow {
  id: number;
  subject: string;
  join_url: string;
  start_time: string;
  end_time: string;
  analysis_error: string | null;
  processed_at: string | null;
  updated_at: string;
}


/**
 * Fetches meetings from Microsoft Graph for the next seven days.
 *
 * @param accessToken - A valid Azure AD access token with Calendars.Read scope
 * @returns {Promise<UpcomingMeeting[]>} Upcoming meetings sorted by start time.
 */
export async function fetchUpcomingMeetings(accessToken: string): Promise<UpcomingMeeting[]> {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);

  const params = new URLSearchParams({
    startDateTime: now.toISOString(),
    endDateTime: nextWeek.toISOString(),
    "$select": "id,subject,start,end,isOnlineMeeting,onlineMeeting,attendees",
    "$orderby": "start/dateTime asc",
    "$top": "50",
  });

  const url = `${API.GRAPH_BASE_URL}/me/calendarView?${params.toString()}`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching dashboard meetings", networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching dashboard meetings", res);
    return [];
  }

  const data = (await res.json()) as GraphResponse<GraphCalendarEvent>;
  const meetings = data.value ?? [];

  return meetings.map(mapGraphMeeting);
}

/**
 * Fetches meeting count deltas for the next seven days against the previous seven days.
 *
 * @param accessToken - A valid Azure AD access token with Calendars.Read scope
 * @returns {Promise<{ current: number; previous: number }>} Current and previous meeting counts.
 */
export async function fetchUpcomingMeetingDelta(
  accessToken: string,
  current = 0
): Promise<{ current: number; previous: number }> {
  const now = new Date();
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const previousMeetings = await getMeetings(
    accessToken,
    previousWeekStart.toISOString(),
    now.toISOString(),
    "start/dateTime asc"
  );

  return {
    current,
    previous: previousMeetings.length,
  };
}

/**
 * Fetches all analysed meetings and the previous-week count for the KPI delta.
 * Replaces the former `fetchAnalysedTodayCount` + `fetchAnalysedMeetings` pair.
 * `current` is derived on the caller side from `meetings.length` so the KPI count
 * is always identical to the rendered list length.
 *
 * @returns {Promise<{ meetings: AnalysedMeeting[]; previousWeekCount: number }>}
 */
export async function fetchAnalysedMeetings(): Promise<AnalysedMeetingsSummary> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const [meetingsResult, previousWeekResult] = await Promise.all([
    supabase
      .from("meeting_transcript_insights")
      .select("id, subject, start_time, created_at", { count: "exact" })
      .eq("analysis_status", "completed")
      .order("start_time", { ascending: false }),
    supabase
      .from("meeting_transcript_insights")
      .select("*", { count: "exact", head: true })
      .eq("analysis_status", "completed")
      .gte("created_at", previousWeekStart.toISOString())
      .lt("created_at", now.toISOString()),
  ]);

  if (meetingsResult.error) {
    logErrorTrace("Failed to fetch analysed meetings", meetingsResult.error);
    return { meetings: [], totalCount: 0, previousWeekCount: 0 };
  }

  const meetings = (meetingsResult.data as RawAnalysedMeetingRow[] ?? []).map((row) => ({
    id: String(row.id),
    subject: row.subject,
    meetingStartTime: row.start_time,
    summarizedAt: row.created_at,
  }));

  return {
    meetings,
    totalCount: meetingsResult.count ?? meetings.length,
    previousWeekCount: previousWeekResult.count ?? 0,
  };
}

/**
 * Fetches meeting risk totals and severity distribution.
 *
 * @returns {Promise<{ counts: RiskCounts; total: number; previousWeekTotal: number }>}
 * Risk counts and prior-week total for KPI trend display.
 */
export async function fetchRiskCounts(): Promise<RiskSummary> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const previousWeekEnd = new Date(now.getTime() - ONE_WEEK_IN_MS);
  const previousWeekStart = new Date(now.getTime() - 2 * ONE_WEEK_IN_MS);

  const [allRisksResult, previousWeekResult] = await Promise.all([
    supabase
      .from("meeting_risk_analysis")
      .select("severity"),
    supabase
      .from("meeting_risk_analysis")
      .select("*", { count: "exact", head: true })
      .gte("created_at", previousWeekStart.toISOString())
      .lt("created_at", previousWeekEnd.toISOString()),
  ]);

  if (allRisksResult.error) {
    logErrorTrace("Failed to fetch risk counts", allRisksResult.error);
    return { counts: getEmptyRiskCounts(), total: 0, previousWeekTotal: 0 };
  }

  const counts = getEmptyRiskCounts();
  for (const row of allRisksResult.data ?? []) {
    const sev = String(row.severity || "").toLowerCase();
    if (sev === "high") counts.high++;
    else if (sev === "medium") counts.medium++;
    else if (sev === "low") counts.low++;
  }

  return {
    counts,
    total: counts.high + counts.medium + counts.low,
    previousWeekTotal: previousWeekResult.count ?? 0,
  };
}

/**
 * Fetches detailed risk items for the dashboard.
 *
 * @returns {Promise<DetailedRisk[]>} List of risks with meeting subjects.
 */
export async function fetchDetailedRisks(): Promise<DetailedRisk[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_risk_analysis")
    .select(
      `
      id,
      risk,
      severity,
      mitigation,
      owner,
      created_at,
      insight:meeting_transcript_insights (
        subject
      )
    `
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    logErrorTrace("Failed to fetch detailed risks", error);
    return [];
  }

  const mapped = (data ?? []).map((row) => mapDetailedRiskRow(row as unknown as RawDetailedRiskRow));

  const high = mapped.filter((r) => r.severity === "High").slice(0, DASHBOARD_LIST_LIMIT);
  const medium = mapped.filter((r) => r.severity === "Medium").slice(0, DASHBOARD_LIST_LIMIT);
  const low = mapped.filter((r) => r.severity === "Low").slice(0, DASHBOARD_LIST_LIMIT);

  return [...high, ...medium, ...low].sort(
    (a, b) => new Date(b.fetchedAt).getTime() - new Date(a.fetchedAt).getTime()
  );
}

export async function fetchFailedAnalyses(): Promise<FailedAnalysis[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select("id,subject,join_url,start_time,end_time,analysis_error,processed_at,updated_at")
    .eq("analysis_status", "failed")
    .order("updated_at", { ascending: false })
    .limit(DASHBOARD_LIST_LIMIT);

  if (error) {
    logErrorTrace("Failed to fetch failed analyses", error);
    return [];
  }

  return ((data as RawFailedAnalysisRow[] | null) ?? []).map((row) => ({
    id: String(row.id),
    subject: row.subject,
    joinUrl: row.join_url,
    meetingStartTime: row.start_time,
    meetingEndTime: row.end_time,
    error: row.analysis_error ?? "Analysis failed without a recorded error.",
    failedAt: row.processed_at ?? row.updated_at,
  }));
}

/**
 * Fetches pending action items for the dashboard preview.
 *
 * @returns {Promise<{ items: PendingActionItem[]; totalCount: number; overdueCount: number }>}
 * Top three action items, total pending count, and overdue count.
 */
export async function fetchPendingActionItems(
  user: Session["user"] | null | undefined
): Promise<ActionItemsSummary> {
  const tasks = await getActiveTasks();
  const items = tasks.map((task) => ({
    id: String(task.id),
    title: task.task,
    dueDate: task.deadlineIso,
    deadlineStatus: getActionItemStatus(task.deadlineIso),
    status: task.status,
    meetingSubject: task.meetingSubject,
    owner: task.owner,
  }));

  const sortedItems = [...items].sort((a, b) => {
    const statusOrder = { overdue: 0, today: 1, upcoming: 2 };
    const statusDiff = statusOrder[a.deadlineStatus] - statusOrder[b.deadlineStatus];
    if (statusDiff !== 0) {
      return statusDiff;
    }

    const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  return {
    items: sortedItems,
    totalCount: items.length,
    overdueCount: items.filter((item) => item.deadlineStatus === "overdue").length,
  };
}
