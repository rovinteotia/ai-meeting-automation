import "server-only";

import type {
  DetailedRisk,
  FailedAnalysis,
  RiskSummary,
  AnalysedMeetingsSummary,
} from "@/features/dashboard/types";
import {
  RawDetailedRiskRow,
  getEmptyRiskCounts,
  mapDetailedRiskRow,
} from "@/features/dashboard/lib/dashboard-utils";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_IN_MS = 7 * ONE_DAY_IN_MS;
const DASHBOARD_LIST_LIMIT = 12;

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

export async function fetchAnalysedMeetings(userEmail: string): Promise<AnalysedMeetingsSummary> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const previousWeekStart = new Date(now.getTime() - ONE_WEEK_IN_MS);

  const [meetingsResult, previousWeekResult] = await Promise.all([
    supabase
      .from("meeting_transcript_insights")
      .select("id, subject, start_time, created_at", { count: "exact" })
      .eq("user_email", userEmail)
      .eq("analysis_status", "completed")
      .order("start_time", { ascending: false }),
    supabase
      .from("meeting_transcript_insights")
      .select("*", { count: "exact", head: true })
      .eq("user_email", userEmail)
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

export async function fetchRiskCounts(userEmail: string): Promise<RiskSummary> {
  const supabase = getSupabaseAdmin();
  const now = new Date();
  const previousWeekEnd = new Date(now.getTime() - ONE_WEEK_IN_MS);
  const previousWeekStart = new Date(now.getTime() - 2 * ONE_WEEK_IN_MS);

  const [allRisksResult, previousWeekResult] = await Promise.all([
    supabase
      .from("meeting_risk_analysis")
      .select("severity, insight:meeting_transcript_insights!inner(user_email)")
      .eq("insight.user_email", userEmail),
    supabase
      .from("meeting_risk_analysis")
      .select("id, insight:meeting_transcript_insights!inner(user_email)", { count: "exact", head: true })
      .eq("insight.user_email", userEmail)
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

export async function fetchDetailedRisks(userEmail: string): Promise<DetailedRisk[]> {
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
      status,
      created_at,
      insight:meeting_transcript_insights!inner (
        subject,
        user_email
      )
    `
    )
    .eq("insight.user_email", userEmail)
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

export async function fetchFailedAnalyses(userEmail: string): Promise<FailedAnalysis[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select("id,subject,join_url,start_time,end_time,analysis_error,processed_at,updated_at")
    .eq("user_email", userEmail)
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
