import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

export type WeeklyTranscriptSummaryRecord = {
  id: string;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  summary: string | null;
  action_items: Record<string, unknown>[] | null;
  risk_items: Record<string, unknown>[] | null;
  decision_items: Record<string, unknown>[] | null;
  follow_up_activities: Record<string, unknown>[] | null;
  meeting_count: number;
  onenote_page_id: string | null;
  onenote_section_id: string | null;
  status: "published" | "placeholder";
  created_at: string;
  updated_at: string;
};

export type UpsertWeeklyTranscriptInput = {
  userEmail: string;
  seriesKey: string;
  sectionName: string;
  monthLabel: string;
  weekNumber: number;
  pageTitle: string;
  segmentStartDate: string;
  segmentEndDate: string;
  meetingCount: number;
  insight: MeetingTranscriptInsight | null;
  onenotePageId?: string | null;
  onenoteSectionId?: string | null;
  status: "published" | "placeholder";
};

export async function upsertWeeklyTranscriptSummary(
  input: UpsertWeeklyTranscriptInput
): Promise<WeeklyTranscriptSummaryRecord> {
  const supabase = await createServerSupabaseClient();

  const data = {
    user_email: input.userEmail,
    series_key: input.seriesKey,
    section_name: input.sectionName,
    month_label: input.monthLabel,
    week_number: input.weekNumber,
    page_title: input.pageTitle,
    segment_start_date: input.segmentStartDate,
    segment_end_date: input.segmentEndDate,
    meeting_count: input.meetingCount,
    summary: input.insight?.raw_summary ?? null,
    action_items: input.insight?.action_items ?? null,
    risk_items: input.insight?.risk_analysis ?? null,
    decision_items: input.insight?.key_decisions ?? null,
    follow_up_activities: input.insight?.follow_up_activities ?? null,
    onenote_page_id: input.onenotePageId ?? null,
    onenote_section_id: input.onenoteSectionId ?? null,
    status: input.status,
  };

  const { data: record, error } = await supabase
    .from("weekly_transcript_summaries")
    .upsert(data, { onConflict: "user_email,series_key,page_title" })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to upsert weekly transcript summary: ${error.message}`);
  }

  return record;
}

export async function getWeeklyTranscriptSummaries(
  userEmail: string,
  seriesKey: string
): Promise<WeeklyTranscriptSummaryRecord[]> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("weekly_transcript_summaries")
    .select()
    .eq("user_email", userEmail)
    .eq("series_key", seriesKey)
    .order("segment_start_date", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch weekly transcript summaries: ${error.message}`);
  }

  return data;
}

export async function getWeeklyTranscriptSummaryByKey(
  userEmail: string,
  seriesKey: string,
  pageTitle: string
): Promise<WeeklyTranscriptSummaryRecord | null> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("weekly_transcript_summaries")
    .select()
    .eq("user_email", userEmail)
    .eq("series_key", seriesKey)
    .eq("page_title", pageTitle)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch weekly transcript summary by key: ${error.message}`);
  }

  return data;
}

export async function getWeeklyTranscriptSummaryById(
  id: string
): Promise<WeeklyTranscriptSummaryRecord | null> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("weekly_transcript_summaries")
    .select()
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch weekly transcript summary by id: ${error.message}`);
  }

  return data;
}

export async function listDistinctSeries(
  userEmail: string
): Promise<Array<{ series_key: string; section_name: string }>> {
  const supabase = await createServerSupabaseClient();

  // Query all and deduplicate.
  const { data, error } = await supabase
    .from("weekly_transcript_summaries")
    .select("series_key, section_name, created_at")
    .eq("user_email", userEmail)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch distinct series: ${error.message}`);
  }

  const seen = new Set<string>();
  const result: Array<{ series_key: string; section_name: string }> = [];

  for (const row of data) {
    if (!seen.has(row.series_key)) {
      seen.add(row.series_key);
      result.push({
        series_key: row.series_key,
        section_name: row.section_name,
      });
    }
  }

  return result.sort((a, b) => a.section_name.localeCompare(b.section_name));
}

export async function deleteWeeklyTranscriptSummariesBySeries(
  userEmail: string,
  seriesKey: string
): Promise<number> {
  const supabase = await createServerSupabaseClient();
  const { error, count } = await supabase
    .from("weekly_transcript_summaries")
    .delete({ count: "exact" })
    .eq("user_email", userEmail)
    .eq("series_key", seriesKey);

  if (error) {
    throw new Error(`Failed to delete distinct series: ${error.message}`);
  }

  return count ?? 0;
}

export async function deleteWeeklyTranscriptSummaryById(
  userEmail: string,
  id: string
): Promise<void> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("weekly_transcript_summaries")
    .delete()
    .eq("user_email", userEmail)
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to delete summary by id: ${error.message}`);
  }
}
