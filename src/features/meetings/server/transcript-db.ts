import "server-only";

import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { listOneDriveFiles, getOneDriveFileContent } from "@/features/onedrive/server/onedrive-service";
import { APP_CONFIG } from "@/shared/config/constants";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import { fetchMeetingTranscript } from "./transcript-fetcher";

export function extractTranscriptBodyFromMarkdown(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) {
        return false;
      }

      if (line === "---" || line === "_No transcript content available._") {
        return false;
      }

      if (line.startsWith("# Raw Transcript:") || line.startsWith("**Date:**")) {
        return false;
      }

      return true;
    })
    .join("\n")
    .trim();
}

type InsightRow = {
  id: number;
  raw_summary: string | null;
  subject: string;
  start_time: string;
  end_time: string;
  join_url: string;
  meeting_speaker_key_points: { speaker: string; point: string }[];
  meeting_action_items: {
    task: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
    notes: string | null;
  }[];
  meeting_key_decisions: { decision: string }[];
  meeting_follow_up_activities: {
    activity: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
  }[];
  meeting_risk_analysis: {
    risk: string;
    severity: "High" | "Medium" | "Low";
    owner: string | null;
    mitigation: string;
  }[];
};

export async function fetchInsightById(
  accessToken: string,
  insightId: number
): Promise<MeetingTranscriptInsight | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_transcript_insights")
    .select(
      `
      id, raw_summary, subject, start_time, end_time, join_url,
      meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
      meeting_key_decisions (decision),
      meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
      meeting_speaker_key_points (speaker, point),
      meeting_risk_analysis (risk, severity, owner, mitigation)
      `
    )
    .eq("id", insightId)
    .maybeSingle();

  if (error) {
    logErrorTrace("fetchInsightById: DB error", error);
    throw new Error("Failed to load meeting insight.");
  }

  if (!data) {
    return null;
  }

  const row = data as InsightRow;
  let rawTranscript = "";
  try {
    const expectedFilename = toFilenames(row.subject, row.start_time).transcript;

    const files = await listOneDriveFiles(accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER);
    const match = files.find((f) => f.name === expectedFilename);

    if (match?.id) {
      const archivedTranscript = await getOneDriveFileContent(accessToken, match.id);
      rawTranscript = extractTranscriptBodyFromMarkdown(archivedTranscript);
    }
  } catch (oneDriveErr) {
    logErrorTrace("fetchInsightById: OneDrive transcript fetch failed", oneDriveErr);
  }

  if (!rawTranscript && row.join_url && row.end_time) {
    try {
      const transcriptResult = await fetchMeetingTranscript(
        accessToken,
        row.join_url,
        row.end_time
      );
      rawTranscript = transcriptResult?.fullTranscriptContent ?? "";
    } catch (graphErr) {
      logErrorTrace("fetchInsightById: Graph transcript fallback failed", graphErr);
    }
  }

  return {
    speaker_key_points: (row.meeting_speaker_key_points ?? []).map((r) => ({
      speaker: r.speaker,
      point: r.point,
    })),
    action_items: (row.meeting_action_items ?? []).map((r) => ({
      task: r.task,
      owner: r.owner ?? null,
      deadline_text: r.deadline_text ?? null,
      deadline_iso: r.deadline_iso ?? null,
      notes: r.notes ?? null,
    })),
    key_decisions: (row.meeting_key_decisions ?? []).map((r) => ({
      decision: r.decision,
    })),
    follow_up_activities: (row.meeting_follow_up_activities ?? []).map((r) => ({
      activity: r.activity,
      owner: r.owner ?? null,
      deadline_text: r.deadline_text ?? null,
      deadline_iso: r.deadline_iso ?? null,
    })),
    risk_analysis: (row.meeting_risk_analysis ?? []).map((r) => ({
      risk: r.risk,
      severity: r.severity,
      owner: r.owner ?? null,
      mitigation: r.mitigation,
    })),
    raw_summary: row.raw_summary ?? "",
    raw_transcript: rawTranscript,
  };
}
