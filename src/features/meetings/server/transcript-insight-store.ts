import "server-only";

import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

export type TranscriptInsightRecord = TranscriptInsight & {
  meetingId: string | null;
  transcriptId: string | null;
  joinUrl: string;
  subject: string;
  startTime: string;
  endTime: string;
  transcriptCreatedAt: string | null;
};

export type TranscriptInsightStatusInput = {
  joinUrl: string;
  subject: string;
  startTime: string;
  endTime: string;
  modelName?: string | null;
  promptVersion?: number | null;
};

type TranscriptInsightRow = {
  id: number;
  meeting_id: string | null;
  transcript_id: string | null;
  join_url: string;
  subject: string;
  start_time: string;
  end_time: string;
  transcript_created_at: string | null;
  meeting_speaker_key_points: TranscriptInsight["speaker_key_points"];
  meeting_action_items: TranscriptInsight["action_items"];
  meeting_key_decisions: TranscriptInsight["key_decisions"];
  meeting_follow_up_activities: TranscriptInsight["follow_up_activities"];
  meeting_risk_analysis: TranscriptInsight["risk_analysis"];
  raw_summary: string | null;
  summary_version: number;
};

function parseJsonValue(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function normalizeRawSummary(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const parsed = parseJsonValue(trimmed);
  if (parsed && typeof parsed === "object") {
    const candidate = parsed as Record<string, unknown>;
    const summary =
      candidate.raw_summary ?? candidate.summary ?? candidate.overview ?? candidate.description;
    return typeof summary === "string" ? summary.trim() : "";
  }

  return trimmed;
}

function normalizeArray<T>(
  value: unknown,
  mapper: (item: Record<string, unknown>) => T | null
): T[] {
  const parsedValue =
    typeof value === "string" && value.trim().startsWith("[") ? parseJsonValue(value) : value;
  if (!Array.isArray(parsedValue)) {
    return [];
  }

  return parsedValue
    .map((item) => (item && typeof item === "object" ? mapper(item as Record<string, unknown>) : null))
    .filter((item): item is T => item !== null);
}

function mapRowToRecord(row: TranscriptInsightRow): TranscriptInsightRecord {
  return {
    meetingId: row.meeting_id,
    transcriptId: row.transcript_id,
    joinUrl: row.join_url,
    subject: row.subject,
    startTime: row.start_time,
    endTime: row.end_time,
    transcriptCreatedAt: row.transcript_created_at,
    speaker_key_points: normalizeArray(row.meeting_speaker_key_points, (item) => {
      const speaker = typeof item.speaker === "string" ? item.speaker.trim() : "";
      const point = typeof item.point === "string" ? item.point.trim() : "";
      return speaker && point ? { speaker, point } : null;
    }),
    action_items: normalizeArray(row.meeting_action_items, (item) => {
      const task = typeof item.task === "string" ? item.task.trim() : "";
      if (!task) {
        return null;
      }

      return {
        task,
        owner: typeof item.owner === "string" ? item.owner.trim() || null : null,
        deadline_text:
          typeof item.deadline_text === "string" ? item.deadline_text.trim() || null : null,
        deadline_iso:
          typeof item.deadline_iso === "string" ? item.deadline_iso.trim() || null : null,
        notes: typeof item.notes === "string" ? item.notes.trim() || null : null,
      };
    }),
    key_decisions: normalizeArray(row.meeting_key_decisions, (item) => {
      const decision = typeof item.decision === "string" ? item.decision.trim() : "";
      return decision ? { decision } : null;
    }),
    follow_up_activities: normalizeArray(row.meeting_follow_up_activities, (item) => {
      const activity = typeof item.activity === "string" ? item.activity.trim() : "";
      if (!activity) {
        return null;
      }

      return {
        activity,
        owner: typeof item.owner === "string" ? item.owner.trim() || null : null,
        deadline_text:
          typeof item.deadline_text === "string" ? item.deadline_text.trim() || null : null,
        deadline_iso:
          typeof item.deadline_iso === "string" ? item.deadline_iso.trim() || null : null,
      };
    }),
    risk_analysis: normalizeArray(row.meeting_risk_analysis, (item) => {
      const risk = typeof item.risk === "string" ? item.risk.trim() : "";
      const mitigation = typeof item.mitigation === "string" ? item.mitigation.trim() : "";
      const severity = item.severity;
      if (!risk || !mitigation) {
        return null;
      }

      return {
        risk,
        severity: severity === "High" || severity === "Low" || severity === "Medium" ? severity : "Medium",
        owner: typeof item.owner === "string" ? item.owner.trim() || null : null,
        mitigation,
      };
    }),
    raw_summary: normalizeRawSummary(row.raw_summary),
  };
}

export async function getStoredTranscriptInsight(
  joinUrl: string,
  startTime: string,
  endTime: string,
  summaryVersion: number
): Promise<TranscriptInsightRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select(
      `
      id, meeting_id, transcript_id, join_url, subject, start_time, end_time, transcript_created_at, raw_summary, summary_version,
      meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
      meeting_key_decisions (decision),
      meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
      meeting_speaker_key_points (speaker, point),
      meeting_risk_analysis (risk, severity, owner, mitigation)
      `
    )
    .eq("join_url", joinUrl)
    .eq("start_time", startTime)
    .eq("end_time", endTime)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to load transcript insight", error);
    return null;
  }

  if (!data) {
    return null;
  }

  const row = data as TranscriptInsightRow;
  if (row.summary_version !== summaryVersion) {
    return null;
  }

  return mapRowToRecord(row);
}

export async function storeTranscriptInsight(
  input: TranscriptInsightRecord,
  summaryVersion: number,
  metadata?: {
    modelName?: string | null;
    promptVersion?: number | null;
  }
): Promise<void> {
  const supabase = getSupabaseAdmin();
  
  // 1. Upsert the parent record and get its ID
  const { data: insight, error: upsertError } = await supabase
    .from("meeting_transcript_insights")
    .upsert(
      {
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
      },
      { onConflict: "join_url,start_time,end_time" }
    )
    .select("id")
    .single();

  if (upsertError) {
    throw upsertError;
  }

  const insightId = insight.id;

  // 2. Delete existing child records to replace them cleanly
  await Promise.all([
    supabase.from("meeting_action_items").delete().eq("insight_id", insightId),
    supabase.from("meeting_key_decisions").delete().eq("insight_id", insightId),
    supabase.from("meeting_follow_up_activities").delete().eq("insight_id", insightId),
    supabase.from("meeting_speaker_key_points").delete().eq("insight_id", insightId),
    supabase.from("meeting_risk_analysis").delete().eq("insight_id", insightId),
  ]);

  // 3. Insert new child records if any exist
  const insertions = [];

  if (input.action_items && input.action_items.length > 0) {
    insertions.push(
      supabase.from("meeting_action_items").insert(
        input.action_items.map((item) => ({ ...item, insight_id: insightId }))
      )
    );
  }

  if (input.key_decisions && input.key_decisions.length > 0) {
    insertions.push(
      supabase.from("meeting_key_decisions").insert(
        input.key_decisions.map((item) => ({ ...item, insight_id: insightId }))
      )
    );
  }

  if (input.follow_up_activities && input.follow_up_activities.length > 0) {
    insertions.push(
      supabase.from("meeting_follow_up_activities").insert(
        input.follow_up_activities.map((item) => ({ ...item, insight_id: insightId }))
      )
    );
  }

  if (input.speaker_key_points && input.speaker_key_points.length > 0) {
    insertions.push(
      supabase.from("meeting_speaker_key_points").insert(
        input.speaker_key_points.map((item) => ({ ...item, insight_id: insightId }))
      )
    );
  }

  if (input.risk_analysis && input.risk_analysis.length > 0) {
    insertions.push(
      supabase.from("meeting_risk_analysis").insert(
        input.risk_analysis.map((item) => ({ ...item, insight_id: insightId }))
      )
    );
  }

  if (insertions.length > 0) {
    const results = await Promise.all(insertions);
    const error = results.find((result) => result.error)?.error;
    if (error) {
      logErrorTrace("Failed to insert child records", error);
      throw error;
    }
  }
}

export async function markTranscriptInsightProcessing(
  input: TranscriptInsightStatusInput
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("meeting_transcript_insights")
    .upsert(
      {
        join_url: input.joinUrl,
        subject: input.subject,
        start_time: input.startTime,
        end_time: input.endTime,
        analysis_status: "processing",
        analysis_error: null,
        model_name: input.modelName ?? null,
        prompt_version: input.promptVersion ?? null,
        processing_started_at: new Date().toISOString(),
      },
      { onConflict: "join_url,start_time,end_time" }
    );

  if (error) {
    logErrorTrace("Failed to mark transcript insight as processing", error);
  }
}

export async function markTranscriptInsightFailed(
  input: TranscriptInsightStatusInput & { error: string }
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("meeting_transcript_insights")
    .upsert(
      {
        join_url: input.joinUrl,
        subject: input.subject,
        start_time: input.startTime,
        end_time: input.endTime,
        analysis_status: "failed",
        analysis_error: input.error,
        model_name: input.modelName ?? null,
        prompt_version: input.promptVersion ?? null,
        processed_at: new Date().toISOString(),
      },
      { onConflict: "join_url,start_time,end_time" }
    );

  if (error) {
    logErrorTrace("Failed to mark transcript insight as failed", error);
  }
}
