import "server-only";

import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight.schema";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";

export type TranscriptInsightRecord = TranscriptInsight & {
  meetingId: string | null;
  transcriptId: string | null;
  joinUrl: string;
  subject: string;
  startTime: string;
  endTime: string;
  transcriptCreatedAt: string | null;
};

type TranscriptInsightRow = {
  meeting_id: string | null;
  transcript_id: string | null;
  join_url: string;
  subject: string;
  start_time: string;
  end_time: string;
  transcript_created_at: string | null;
  speaker_key_points: TranscriptInsight["speaker_key_points"];
  action_items: TranscriptInsight["action_items"];
  key_decisions: TranscriptInsight["key_decisions"];
  follow_up_activities: TranscriptInsight["follow_up_activities"];
  risk_analysis: TranscriptInsight["risk_analysis"];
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
    speaker_key_points: normalizeArray(row.speaker_key_points, (item) => {
      const speaker = typeof item.speaker === "string" ? item.speaker.trim() : "";
      const point = typeof item.point === "string" ? item.point.trim() : "";
      return speaker && point ? { speaker, point } : null;
    }),
    action_items: normalizeArray(row.action_items, (item) => {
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
    key_decisions: normalizeArray(row.key_decisions, (item) => {
      const decision = typeof item.decision === "string" ? item.decision.trim() : "";
      return decision ? { decision } : null;
    }),
    follow_up_activities: normalizeArray(row.follow_up_activities, (item) => {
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
    risk_analysis: normalizeArray(row.risk_analysis, (item) => {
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
      "meeting_id, transcript_id, join_url, subject, start_time, end_time, transcript_created_at, speaker_key_points, action_items, key_decisions, follow_up_activities, risk_analysis, raw_summary, summary_version"
    )
    .eq("join_url", joinUrl)
    .eq("start_time", startTime)
    .eq("end_time", endTime)
    .maybeSingle();

  if (error) {
    console.error("[TranscriptInsightStore] Failed to load transcript insight", error);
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
  summaryVersion: number
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("meeting_transcript_insights").upsert(
    {
      meeting_id: input.meetingId,
      transcript_id: input.transcriptId,
      join_url: input.joinUrl,
      subject: input.subject,
      start_time: input.startTime,
      end_time: input.endTime,
      transcript_created_at: input.transcriptCreatedAt,
      speaker_key_points: input.speaker_key_points,
      action_items: input.action_items,
      key_decisions: input.key_decisions,
      follow_up_activities: input.follow_up_activities,
      risk_analysis: input.risk_analysis,
      raw_summary: input.raw_summary,
      summary_version: summaryVersion,
    },
    { onConflict: "join_url,start_time,end_time" }
  );

  if (error) {
    throw error;
  }
}
