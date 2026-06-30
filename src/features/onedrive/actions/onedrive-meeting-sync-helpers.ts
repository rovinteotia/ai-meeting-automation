import type { DbMeetingRow, SyncResult } from "@/features/onedrive/types";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptRisk } from "@/features/meetings/lib/transcript-insight-schema";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/features/meetings/server/meetings-service";
import { cleanVttTranscript } from "@/shared/utils/transcript";

export function createEmptySyncResult(error?: string): SyncResult {
  return { success: false, uploaded: 0, skipped: 0, deleted: 0, failed: 0, error };
}

export function normalizeRiskSeverity(severity: string): TranscriptRisk["severity"] {
  if (severity === "High" || severity === "Medium" || severity === "Low") return severity;
  const normalized = severity.toLowerCase();
  if (normalized === "high" || normalized === "medium" || normalized === "low") {
    return (normalized.charAt(0).toUpperCase() + normalized.slice(1)) as TranscriptRisk["severity"];
  }
  return "Medium";
}

export function mapDbRowToInsight(meeting: DbMeetingRow): MeetingTranscriptInsight {
  return {
    speaker_key_points: (meeting.meeting_speaker_key_points ?? []).map((point) => ({
      speaker: point.speaker, point: point.point,
    })),
    action_items: (meeting.meeting_action_items ?? []).map((item) => ({
      task: item.task, owner: item.owner, deadline_text: item.deadline_text,
      deadline_iso: item.deadline_iso, notes: item.notes,
    })),
    key_decisions: (meeting.meeting_key_decisions ?? []).map((decision) => ({
      decision: decision.decision,
    })),
    follow_up_activities: (meeting.meeting_follow_up_activities ?? []).map((activity) => ({
      activity: activity.activity, owner: activity.owner,
      deadline_text: activity.deadline_text, deadline_iso: activity.deadline_iso,
    })),
    risk_analysis: (meeting.meeting_risk_analysis ?? []).map((risk) => ({
      risk: risk.risk, severity: normalizeRiskSeverity(risk.severity),
      owner: risk.owner, mitigation: risk.mitigation ?? "",
    })),
    raw_summary: meeting.raw_summary ?? "",
    raw_transcript: "",
  };
}

export async function fetchRawTranscriptForMeeting(
  accessToken: string,
  joinUrl: string,
  endTime: string
): Promise<string | null> {
  const onlineMeeting = await getOnlineMeetingByUrl(accessToken, joinUrl).catch(() => null);
  if (!onlineMeeting) return null;

  const transcripts = await getTranscripts(accessToken, onlineMeeting.id).catch(() => []);
  if (transcripts.length === 0) return null;

  const meetingEnd = new Date(endTime).getTime();
  let bestMatch = transcripts[0];
  let smallestDiff = Number.MAX_VALUE;

  for (const transcript of transcripts) {
    const diff = Math.abs(new Date(transcript.createdDateTime).getTime() - meetingEnd);
    if (diff < smallestDiff) { smallestDiff = diff; bestMatch = transcript; }
  }

  const rawVtt = await getTranscriptContent(accessToken, onlineMeeting.id, bestMatch.id).catch(() => null);
  return rawVtt ? cleanVttTranscript(rawVtt) : null;
}
