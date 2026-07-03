import "server-only";

import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  type TranscriptInsightRecord,
  type TranscriptInsightRow,
  mapRowToRecord,
} from "./transcript-insight-mappers";

export type { TranscriptInsightRecord } from "./transcript-insight-mappers";

export type TranscriptInsightStatusInput = {
  userEmail: string;
  joinUrl: string;
  subject: string;
  startTime: string;
  endTime: string;
  modelName?: string | null;
  promptVersion?: number | null;
};

export async function getStoredTranscriptInsight(
  userEmail: string,
  joinUrl: string,
  startTime: string,
  endTime: string,
  summaryVersion: number
): Promise<TranscriptInsightRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select(`
      id, meeting_id, transcript_id, join_url, subject, start_time, end_time, transcript_created_at, raw_summary, summary_version,
      meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
      meeting_key_decisions (decision),
      meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
      meeting_speaker_key_points (speaker, point),
      meeting_risk_analysis (risk, severity, owner, mitigation)
    `)
    .eq("user_email", userEmail)
    .eq("join_url", joinUrl)
    .eq("start_time", startTime)
    .eq("end_time", endTime)
    .maybeSingle();

  if (error) { logErrorTrace("Failed to load transcript insight", error); return null; }
  if (!data) return null;

  const row = data as TranscriptInsightRow;
  if (row.summary_version !== summaryVersion) return null;
  return mapRowToRecord(row);
}

export async function getRecentTranscriptInsights(
  userEmail: string,
  sinceDate: Date
): Promise<TranscriptInsightRecord[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select(`
      id, meeting_id, transcript_id, join_url, subject, start_time, end_time, transcript_created_at, raw_summary, summary_version,
      meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
      meeting_key_decisions (decision),
      meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
      meeting_speaker_key_points (speaker, point),
      meeting_risk_analysis (risk, severity, owner, mitigation)
    `)
    .eq("user_email", userEmail)
    .gte("start_time", sinceDate.toISOString())
    .order("start_time", { ascending: false });

  if (error) {
    logErrorTrace("Failed to load recent transcript insights", error);
    return [];
  }
  if (!data) return [];

  return (data as TranscriptInsightRow[]).map(mapRowToRecord);
}

export async function storeTranscriptInsight(
  userEmail: string,
  input: TranscriptInsightRecord,
  summaryVersion: number,
  metadata?: { modelName?: string | null; promptVersion?: number | null }
): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { data: insight, error: upsertError } = await supabase
    .from("meeting_transcript_insights")
    .upsert({
      user_email: userEmail,
      meeting_id: input.meetingId,
      transcript_id: input.transcriptId,
      join_url: input.joinUrl,
      subject: input.subject,
      start_time: input.startTime,
      end_time: input.endTime,
      transcript_created_at: input.transcriptCreatedAt,
      raw_summary: input.raw_summary,
      summary_version: summaryVersion,
      analysis_status: "completed",
      analysis_error: null,
      model_name: metadata?.modelName ?? null,
      prompt_version: metadata?.promptVersion ?? summaryVersion,
      processed_at: new Date().toISOString(),
    }, { onConflict: "user_email,join_url,start_time,end_time" })
    .select("id")
    .single();

  if (upsertError) throw upsertError;
  const insightId = insight.id;

  await Promise.all([
    supabase.from("meeting_action_items").delete().eq("insight_id", insightId),
    supabase.from("meeting_key_decisions").delete().eq("insight_id", insightId),
    supabase.from("meeting_follow_up_activities").delete().eq("insight_id", insightId),
    supabase.from("meeting_speaker_key_points").delete().eq("insight_id", insightId),
    supabase.from("meeting_risk_analysis").delete().eq("insight_id", insightId),
  ]);

  const insertions = [];

  if (input.action_items?.length) insertions.push(supabase.from("meeting_action_items").insert(input.action_items.map((item) => ({ ...item, insight_id: insightId }))));
  if (input.key_decisions?.length) insertions.push(supabase.from("meeting_key_decisions").insert(input.key_decisions.map((item) => ({ ...item, insight_id: insightId }))));
  if (input.follow_up_activities?.length) insertions.push(supabase.from("meeting_follow_up_activities").insert(input.follow_up_activities.map((item) => ({ ...item, insight_id: insightId }))));
  if (input.speaker_key_points?.length) insertions.push(supabase.from("meeting_speaker_key_points").insert(input.speaker_key_points.map((item) => ({ ...item, insight_id: insightId }))));
  if (input.risk_analysis?.length) insertions.push(supabase.from("meeting_risk_analysis").insert(input.risk_analysis.map((item) => ({ ...item, insight_id: insightId }))));

  if (insertions.length > 0) {
    const results = await Promise.all(insertions);
    const error = results.find((r) => (r as { error?: Error }).error)?.error;
    if (error) { logErrorTrace("Failed to insert child records", error); throw error; }
  }
}

export async function markTranscriptInsightProcessing(input: TranscriptInsightStatusInput): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("meeting_transcript_insights")
    .upsert({
      user_email: input.userEmail, join_url: input.joinUrl, subject: input.subject,
      start_time: input.startTime, end_time: input.endTime,
      analysis_status: "processing", analysis_error: null,
      model_name: input.modelName ?? null, prompt_version: input.promptVersion ?? null,
      processing_started_at: new Date().toISOString(),
    }, { onConflict: "user_email,join_url,start_time,end_time" });

  if (error) logErrorTrace("Failed to mark transcript insight as processing", error);
}

export async function markTranscriptInsightFailed(input: TranscriptInsightStatusInput & { error: string }): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("meeting_transcript_insights")
    .upsert({
      user_email: input.userEmail, join_url: input.joinUrl, subject: input.subject,
      start_time: input.startTime, end_time: input.endTime,
      analysis_status: "failed", analysis_error: input.error,
      model_name: input.modelName ?? null, prompt_version: input.promptVersion ?? null,
      processed_at: new Date().toISOString(),
    }, { onConflict: "user_email,join_url,start_time,end_time" });

  if (error) logErrorTrace("Failed to mark transcript insight as failed", error);
}
