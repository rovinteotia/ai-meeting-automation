import "server-only";

import type {
  PendingActionItem,
  RiskCounts,
  RiskSeverity,
  RiskSeverityKey,
  UpcomingMeeting,
  DetailedRisk,
  RiskSummary,
  ActionItemsSummary,
  AnalysedMeetingsSummary,
} from "@/features/dashboard/types/dashboard.types";
import type { OutlookEvent } from "@/features/meetings/types/meeting.types";
import { getMeetings } from "@/features/meetings/server/meetings.service";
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
const RISK_SEVERITIES: RiskSeverityKey[] = ["high", "medium", "low"];

interface GraphResponse<T> {
  value?: T[];
}

interface RawActionItemRow {
  id: number;
  task: string;
  owner: string | null;
  deadline_iso: string | null;
  insight: {
    subject: string;
  } | null;
}

interface RawAnalysedMeetingRow {
  id: number;
  subject: string;
  start_time: string;
  created_at: string;
}

interface RawDetailedRiskRow {
  id: number;
  risk: string;
  severity: string;
  mitigation: string;
  owner: string;
  created_at: string;
  insight: {
    subject: string;
  } | null;
}

type GraphCalendarEvent = OutlookEvent & {
  attendees?: unknown[];
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

interface DeltaResult {
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
}

function formatDelta(current: number, previous: number, noun = "from last week"): DeltaResult {
  const diff = current - previous;

  if (diff > 0) {
    return {
      delta: `\u2191 ${diff} ${noun}`,
      deltaType: "positive",
    };
  }

  if (diff < 0) {
    return {
      delta: `\u2193 ${Math.abs(diff)} ${noun}`,
      deltaType: "negative",
    };
  }

  return {
    delta: "",
    deltaType: "neutral",
  };
}

function getActionItemStatus(dueDate: string | null): PendingActionItem["status"] {
  if (!dueDate) {
    return "upcoming";
  }

  const today = startOfLocalDay(new Date());
  const tomorrow = endOfLocalDay(new Date());
  const due = new Date(dueDate);

  if (Number.isNaN(due.getTime())) {
    return "upcoming";
  }

  if (due < today) {
    return "overdue";
  }

  if (due < tomorrow) {
    return "today";
  }

  return "upcoming";
}

function mapGraphMeeting(meeting: GraphCalendarEvent): UpcomingMeeting {
  return {
    id: meeting.id,
    subject: meeting.subject || "No subject",
    startDateTime: meeting.start.dateTime,
    endDateTime: meeting.end.dateTime,
    startTimeZone: meeting.start.timeZone,
    endTimeZone: meeting.end.timeZone,
    attendeeCount: meeting.attendees?.length ?? 0,
    teamsJoinUrl: meeting.onlineMeeting?.joinUrl ?? null,
  };
}

function getEmptyRiskCounts(): RiskCounts {
  return { high: 0, medium: 0, low: 0 };
}

function normalizeRiskSeverity(severity: string): RiskSeverity {
  const normalized = severity.trim().toLowerCase();

  if (normalized === "high" || normalized === "low" || normalized === "medium") {
    return (normalized.charAt(0).toUpperCase() + normalized.slice(1)) as RiskSeverity;
  }

  return "Medium";
}

function mapDetailedRiskRow(row: RawDetailedRiskRow): DetailedRisk {
  return {
    id: String(row.id),
    risk: row.risk,
    severity: normalizeRiskSeverity(row.severity),
    mitigation: row.mitigation,
    meetingSubject: row.insight?.subject ?? "Unknown meeting",
    owner: row.owner,
    fetchedAt: row.created_at,
  };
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
      .order("start_time", { ascending: false })
      .limit(DASHBOARD_LIST_LIMIT),
    supabase
      .from("meeting_transcript_insights")
      .select("*", { count: "exact", head: true })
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

  const [severityResults, previousWeekResult] = await Promise.all([
    Promise.all(
      RISK_SEVERITIES.map((severity) =>
        supabase
          .from("meeting_risk_analysis")
          .select("*", { count: "exact", head: true })
          .ilike("severity", severity)
      )
    ),
    supabase
      .from("meeting_risk_analysis")
      .select("*", { count: "exact", head: true })
      .gte("created_at", previousWeekStart.toISOString())
      .lt("created_at", previousWeekEnd.toISOString()),
  ]);

  const failedResult = severityResults.find((result) => result.error);
  if (failedResult?.error) {
    logErrorTrace("Failed to fetch risk counts", failedResult.error);
    return { counts: getEmptyRiskCounts(), total: 0, previousWeekTotal: 0 };
  }

  const counts = RISK_SEVERITIES.reduce<RiskCounts>((acc, severity, index) => {
    acc[severity] = severityResults[index]?.count ?? 0;
    return acc;
  }, getEmptyRiskCounts());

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

  const results = await Promise.all(
    RISK_SEVERITIES.map((severity) =>
      supabase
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
        .ilike("severity", severity)
        .order("created_at", { ascending: false })
        .limit(DASHBOARD_LIST_LIMIT)
      )
    );

  const failedResult = results.find((result) => result.error);
  if (failedResult?.error) {
    logErrorTrace("Failed to fetch detailed risks", failedResult.error);
    return [];
  }

  return results
    .flatMap((result) => ((result.data ?? []) as unknown as RawDetailedRiskRow[]).map(mapDetailedRiskRow))
    .sort((a, b) => new Date(b.fetchedAt).getTime() - new Date(a.fetchedAt).getTime());
}

/**
 * Fetches pending action items for the dashboard preview.
 *
 * @returns {Promise<{ items: PendingActionItem[]; totalCount: number; overdueCount: number }>}
 * Top three action items, total pending count, and overdue count.
 */
export async function fetchPendingActionItems(userName: string): Promise<ActionItemsSummary> {
  const normalizedUserName = userName.trim();

  if (!normalizedUserName) {
    return { items: [], totalCount: 0, overdueCount: 0 };
  }

  const supabase = getSupabaseAdmin();

  const today = startOfLocalDay(new Date()).toISOString();

  const [itemsResult, overdueResult] = await Promise.all([
    supabase
      .from("meeting_action_items")
      .select(
        `
      id,
      task,
      owner,
      deadline_iso,
      insight:meeting_transcript_insights (
        subject
      )
    `,
        { count: "exact" }
      )
      .ilike("owner", normalizedUserName)
      .order("deadline_iso", { ascending: true, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(DASHBOARD_LIST_LIMIT),
    supabase
      .from("meeting_action_items")
      .select("*", { count: "exact", head: true })
      .ilike("owner", normalizedUserName)
      .lt("deadline_iso", today),
  ]);

  const { data, error, count } = itemsResult;

  if (error) {
    logErrorTrace("Failed to fetch pending action items", error);
    return { items: [], totalCount: 0, overdueCount: 0 };
  }

  if (!data) {
    return { items: [], totalCount: 0, overdueCount: 0 };
  }

  const items = (data as unknown as RawActionItemRow[]).map((row) => ({
    id: String(row.id),
    title: row.task,
    dueDate: row.deadline_iso,
    status: getActionItemStatus(row.deadline_iso),
    meetingSubject: row.insight?.subject ?? "Unknown meeting",
  }));

  const sortedItems = [...items].sort((a, b) => {
    const statusOrder = { overdue: 0, today: 1, upcoming: 2 };
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) {
      return statusDiff;
    }

    const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  return {
    items: sortedItems.slice(0, 3),
    totalCount: count ?? items.length,
    overdueCount: overdueResult.count ?? items.filter((item) => item.status === "overdue").length,
  };
}

export function buildKpiDelta(current: number, previous: number, noun?: string) {
  return formatDelta(current, previous, noun);
}

