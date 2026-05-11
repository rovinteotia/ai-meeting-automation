import "server-only";

import type {
  PendingActionItem,
  RiskCounts,
  UpcomingMeeting,
  DetailedRisk,
  AnalysedMeeting,
} from "@/features/dashboard/dashboard.types";
import type { OutlookEvent } from "@/features/meetings/meeting.types";
import { getMeetings } from "@/features/meetings/server/meetings.service";
import { API } from "@/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_IN_MS = 7 * ONE_DAY_IN_MS;



interface RawActionItemRow {
  id: number;
  task: string;
  owner: string | null;
  deadline_iso: string | null;
  insight: {
    subject: string;
  } | null;
}

interface RawRiskRow {
  severity: string;
}

interface RawAnalysedMeetingRow {
  id: number;
  subject: string;
  created_at: string;
  meeting_speaker_key_points: { point: string }[] | null;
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

function formatDelta(current: number, previous: number, noun = "from last week"): {
  current: number;
  previous: number;
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
} {
  const diff = current - previous;

  if (diff > 0) {
    return {
      current,
      previous,
      delta: `\u2191 ${diff} ${noun}`,
      deltaType: "positive",
    };
  }

  if (diff < 0) {
    return {
      current,
      previous,
      delta: `\u2193 ${Math.abs(diff)} ${noun}`,
      deltaType: "negative",
    };
  }

  return {
    current,
    previous,
    delta: `No change ${noun}`,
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

  const data = (await res.json()) as { value?: GraphCalendarEvent[] };
  const meetings = data.value ?? [];

  return meetings.map(mapGraphMeeting);
}

/**
 * Fetches meeting count deltas for the next seven days against the previous seven days.
 *
 * @param accessToken - A valid Azure AD access token with Calendars.Read scope
 * @returns {Promise<{ current: number; previous: number }>} Current and previous meeting counts.
 */
export async function fetchUpcomingMeetingDelta(accessToken: string): Promise<{ current: number; previous: number }> {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + ONE_WEEK_IN_MS);
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const [currentMeetings, previousMeetings] = await Promise.all([
    getMeetings(accessToken, now.toISOString(), nextWeek.toISOString(), "start/dateTime asc"),
    getMeetings(
      accessToken,
      previousWeekStart.toISOString(),
      now.toISOString(),
      "start/dateTime asc"
    ),
  ]);

  return {
    current: currentMeetings.length,
    previous: previousMeetings.length,
  };
}

/**
 * Fetches all analysed meetings and the previous-week count for the KPI delta.
 * Replaces the former `fetchAnalysedTodayCount` + `fetchAnalysedMeetings` pair —
 * `current` is derived on the caller side from `meetings.length` so the KPI count
 * is always identical to the rendered list length.
 *
 * @returns {Promise<{ meetings: AnalysedMeeting[]; previousWeekCount: number }>}
 */
export async function fetchAnalysedMeetings(): Promise<{
  meetings: AnalysedMeeting[];
  previousWeekCount: number;
}> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const [meetingsResult, previousWeekResult] = await Promise.all([
    supabase
      .from("meeting_transcript_insights")
      .select(
        `
        id,
        subject,
        created_at,
        meeting_speaker_key_points (point)
      `
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("meeting_transcript_insights")
      .select("*", { count: "exact", head: true })
      .gte("created_at", previousWeekStart.toISOString())
      .lt("created_at", now.toISOString()),
  ]);

  if (meetingsResult.error) {
    logErrorTrace("Failed to fetch analysed meetings", meetingsResult.error);
    return { meetings: [], previousWeekCount: 0 };
  }

  if (previousWeekResult.error) {
    logErrorTrace(
      "Failed to fetch previous week analysed count",
      previousWeekResult.error
    );
  }

  const meetings = (meetingsResult.data as RawAnalysedMeetingRow[]).map((row) => ({
    id: String(row.id),
    subject: row.subject,
    analyzedAt: row.created_at,
    keyTopics: (row.meeting_speaker_key_points ?? [])
      .map((kp) => kp.point)
      .slice(0, 2),
  }));

  return {
    meetings,
    previousWeekCount: previousWeekResult.count ?? 0,
  };
}

/**
 * Fetches meeting risk totals and severity distribution.
 *
 * @returns {Promise<{ counts: RiskCounts; total: number; previousWeekTotal: number }>}
 * Risk counts and prior-week total for KPI trend display.
 */
export async function fetchRiskCounts(): Promise<{
  counts: RiskCounts;
  total: number;
  previousWeekTotal: number;
}> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const currentWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);
  const previousWeekStart = new Date(now.getTime() - 2 * ONE_WEEK_IN_MS);

  const [riskResult, currentWeekResult, previousWeekResult] = await Promise.all([
    supabase.from("meeting_risk_analysis").select("severity"),
    supabase
      .from("meeting_risk_analysis")
      .select("*", { count: "exact", head: true })
      .gte("created_at", currentWeekStart.toISOString())
      .lt("created_at", now.toISOString()),
    supabase
      .from("meeting_risk_analysis")
      .select("*", { count: "exact", head: true })
      .gte("created_at", previousWeekStart.toISOString())
      .lt("created_at", currentWeekStart.toISOString()),
  ]);

  if (riskResult.error) {
    logErrorTrace("Failed to fetch risk counts", riskResult.error);
    return { counts: { high: 0, medium: 0, low: 0 }, total: 0, previousWeekTotal: 0 };
  }

  if (currentWeekResult.error) {
    logErrorTrace(
      "Failed to fetch current week risk count",
      currentWeekResult.error
    );
  }

  if (previousWeekResult.error) {
    logErrorTrace(
      "Failed to fetch previous week risk count",
      previousWeekResult.error
    );
  }

  const counts: RiskCounts = { high: 0, medium: 0, low: 0 };

  (riskResult.data as RawRiskRow[] | null)?.forEach((row) => {
    const severity = row.severity.toLowerCase();
    if (severity === "high" || severity === "medium" || severity === "low") {
      counts[severity]++;
    }
  });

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
    .order("created_at", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch detailed risks", error);
    return [];
  }

  return (data as unknown as RawDetailedRiskRow[]).map((row) => ({
    id: String(row.id),
    risk: row.risk,
    severity: (row.severity.charAt(0).toUpperCase() +
      row.severity.slice(1).toLowerCase()) as "High" | "Medium" | "Low",
    mitigation: row.mitigation,
    meetingSubject: row.insight?.subject ?? "Unknown meeting",
    owner: row.owner,
    fetchedAt: row.created_at,
  }));
}

/**
 * Fetches pending action items for the dashboard preview.
 *
 * @returns {Promise<{ items: PendingActionItem[]; totalCount: number; overdueCount: number }>}
 * Top three action items, total pending count, and overdue count.
 */
export async function fetchPendingActionItems(userName: string): Promise<{
  items: PendingActionItem[];
  totalCount: number;
  overdueCount: number;
}> {
  const normalizedUserName = userName.trim();

  if (!normalizedUserName) {
    return { items: [], totalCount: 0, overdueCount: 0 };
  }

  const supabase = getSupabaseAdmin();

  const { data, error, count } = await supabase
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
    .order("id", { ascending: false });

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
    overdueCount: items.filter((item) => item.status === "overdue").length,
  };
}

export function buildKpiDelta(current: number, previous: number, noun?: string) {
  return formatDelta(current, previous, noun);
}
