import "server-only";

import { API } from "@/shared/config/constants";
import { GraphApiError } from "@/server/clients/graph-client";
import type { MeetingTranscript, OnlineMeeting, OutlookEvent } from "@/features/meetings/types";
import { getTranscriptGraphJson } from "@/features/meetings/server/weekly-transcript-graph";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

function getMeetingJoinUrl(meeting: OutlookEvent): string | null {
  return meeting.onlineMeeting?.joinUrl?.trim() || null;
}

function buildOnlineMeetingUrl(joinUrl: string): string {
  const params = new URLSearchParams({
    "$filter": `joinWebUrl eq '${joinUrl.replaceAll("'", "''")}'`,
  });
  return `${API.GRAPH_BASE_URL}/me/onlineMeetings?${params.toString()}`;
}

function findClosestTranscript(transcripts: MeetingTranscript[], endTime: string) {
  const meetingEnd = new Date(endTime).getTime();
  let closestTranscript: MeetingTranscript | null = null;
  let closestTranscriptDiffMs = Number.POSITIVE_INFINITY;

  for (const transcript of transcripts) {
    if (!transcript.createdDateTime) {
      continue;
    }

    const diff = Math.abs(new Date(transcript.createdDateTime).getTime() - meetingEnd);
    if (diff < closestTranscriptDiffMs) {
      closestTranscript = transcript;
      closestTranscriptDiffMs = diff;
    }
  }

  return {
    closestTranscriptId: closestTranscript?.id ?? null,
    closestTranscriptCreatedAt: closestTranscript?.createdDateTime ?? null,
    closestTranscriptDiffMs: Number.isFinite(closestTranscriptDiffMs)
      ? closestTranscriptDiffMs
      : null,
  };
}

async function logMeetingTranscriptDiagnostics(
  accessToken: string,
  meeting: OutlookEvent
): Promise<void> {
  const joinUrl = getMeetingJoinUrl(meeting);
  if (!joinUrl) {
    return;
  }

  try {
    const onlineMeeting = await getTranscriptGraphJson<{ value?: OnlineMeeting[] }>(
      accessToken,
      buildOnlineMeetingUrl(joinUrl),
      "diagnosing online meeting transcript resources",
      "diagnose online meeting transcript resources",
      {
        message: "Weekly diagnostic online meeting raw API response",
        metadata: { calendarEventId: meeting.id, subject: meeting.subject, joinUrl },
      },
      true
    );
    const meetingId = onlineMeeting.value?.[0]?.id;
    if (!meetingId) {
      logWeeklySyncEvent("Weekly transcript diagnostic result", {
        calendarEventId: meeting.id,
        subject: meeting.subject,
        reason: "online_meeting_not_found",
      });
      return;
    }

    const transcriptResponse = await getTranscriptGraphJson<{ value?: MeetingTranscript[] }>(
      accessToken,
      `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts`,
      "diagnosing meeting transcript list resources",
      "diagnose meeting transcript list resources",
      {
        message: "Weekly diagnostic transcript list raw API response",
        metadata: { calendarEventId: meeting.id, subject: meeting.subject, meetingId, joinUrl },
      },
      true
    );
    const transcripts = transcriptResponse.value ?? [];
    logWeeklySyncEvent("Weekly transcript diagnostic result", {
      calendarEventId: meeting.id,
      subject: meeting.subject,
      meetingId,
      transcriptCount: transcripts.length,
      ...findClosestTranscript(transcripts, meeting.end.dateTime),
    });
  } catch (error: unknown) {
    const reason =
      error instanceof GraphApiError && error.status === 403
        ? "no_delegated_access"
        : error instanceof Error
          ? error.message
          : "Unknown error";
    logWeeklySyncEvent("Weekly transcript diagnostic result", {
      calendarEventId: meeting.id,
      subject: meeting.subject,
      reason,
    });
  }
}

export async function logTranscriptResourceDiagnostics(
  accessToken: string,
  meetings: OutlookEvent[]
): Promise<void> {
  for (const meeting of meetings) {
    await logMeetingTranscriptDiagnostics(accessToken, meeting);
  }
}
