import "server-only";

import { API } from "@/shared/config/constants";
import { GraphApiError } from "@/server/clients/graph-client";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { buildAnalysisTranscriptText } from "@/features/meetings/lib/raw-transcript";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";
import {
  getTranscriptGraphJson,
  getTranscriptVtt,
} from "@/features/meetings/server/weekly-transcript-graph";
import type { MeetingTranscript, OnlineMeeting } from "@/features/meetings/types";

const CHAR_LIMIT = 30_000;
const MAX_TRANSCRIPT_MATCH_WINDOW_MS = 12 * 60 * 60 * 1000;

type MissingTranscriptReason =
  | "online_meeting_not_found"
  | "no_delegated_access"
  | "no_transcript_resource"
  | "no_matching_transcript"
  | "empty_transcript_content";

export type DetailedTranscriptResult =
  | {
      status: "found";
      meetingId: string;
      transcriptId: string;
      transcriptCreatedAt: string | null;
      transcriptContent: string;
      fullTranscriptContent: string;
      analysisTranscriptContent: string;
    }
  | {
      status: "missing";
      reason: MissingTranscriptReason;
      meetingId?: string;
      transcriptId?: string;
      transcriptCount?: number;
      closestTranscriptDiffMs?: number;
    };

async function getOnlineMeeting(
  accessToken: string,
  joinUrl: string,
  signal?: AbortSignal
): Promise<OnlineMeeting | null | "forbidden"> {
  const params = new URLSearchParams({
    "$filter": `joinWebUrl eq '${joinUrl.replaceAll("'", "''")}'`,
  });
  try {
    const data = await getTranscriptGraphJson<{ value?: OnlineMeeting[] }>(
      accessToken,
      `${API.GRAPH_BASE_URL}/me/onlineMeetings?${params.toString()}`,
      "fetching online meeting for weekly transcript; required scope OnlineMeetings.Read",
      "fetch the online meeting",
      {
        message: "Weekly online meeting raw API response",
        metadata: { joinUrl },
      },
      true,
      signal
    );
    return data.value?.[0] ?? null;
  } catch (error: unknown) {
    if (error instanceof GraphApiError && error.status === 403) {
      return "forbidden";
    }
    throw error;
  }
}

async function getMeetingTranscripts(
  accessToken: string,
  meetingId: string,
  joinUrl: string,
  signal?: AbortSignal
): Promise<MeetingTranscript[] | "forbidden"> {
  try {
    let url = `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts`;
    const allTranscripts: MeetingTranscript[] = [];

    while (url) {
      const data = await getTranscriptGraphJson<{ value?: MeetingTranscript[], "@odata.nextLink"?: string }>(
        accessToken,
        url,
        "listing weekly meeting transcripts; required scope OnlineMeetings.Read",
        "list meeting transcripts",
        {
          message: "Weekly transcript list raw API response",
          metadata: { meetingId, joinUrl },
        },
        true,
        signal
      );
      
      if (data.value) {
        allTranscripts.push(...data.value);
      }
      
      url = data["@odata.nextLink"] ?? "";
    }
    
    return allTranscripts;
  } catch (error: unknown) {
    if (error instanceof GraphApiError && error.status === 403) {
      return "forbidden";
    }
    throw error;
  }
}

function findBestTranscript(transcripts: MeetingTranscript[], endTime: string) {
  const meetingEnd = new Date(endTime).getTime();
  let bestMatch: MeetingTranscript | null = null;
  let smallestDiff = Number.POSITIVE_INFINITY;

  for (const transcript of transcripts) {
    if (!transcript.createdDateTime) {
      continue;
    }

    const diff = Math.abs(new Date(transcript.createdDateTime).getTime() - meetingEnd);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = transcript;
    }
  }

  return { bestMatch, smallestDiff };
}

export async function fetchWeeklyMeetingTranscript(
  accessToken: string,
  joinUrl: string,
  endTime: string,
  signal?: AbortSignal
): Promise<DetailedTranscriptResult> {
  const onlineMeeting = await getOnlineMeeting(accessToken, joinUrl, signal);
  if (onlineMeeting === "forbidden") {
    logWeeklySyncEvent("No delegated access to lookup meeting", { joinUrl });
    return { status: "missing", reason: "no_delegated_access" };
  }
  if (!onlineMeeting) {
    return { status: "missing", reason: "online_meeting_not_found" };
  }

  const meetingId = String(onlineMeeting.id);
  const transcriptsResult = await getMeetingTranscripts(accessToken, meetingId, joinUrl, signal);
  if (transcriptsResult === "forbidden") {
    logWeeklySyncEvent("No delegated access to lookup meeting transcripts", { meetingId, joinUrl });
    return { status: "missing", reason: "no_delegated_access", meetingId };
  }
  const transcripts = transcriptsResult;
  if (transcripts.length === 0) {
    return { status: "missing", reason: "no_transcript_resource", meetingId, transcriptCount: 0 };
  }

  const { bestMatch, smallestDiff } = findBestTranscript(transcripts, endTime);
  if (!bestMatch || smallestDiff > MAX_TRANSCRIPT_MATCH_WINDOW_MS) {
    return {
      status: "missing",
      reason: "no_matching_transcript",
      meetingId,
      transcriptCount: transcripts.length,
      closestTranscriptDiffMs: Number.isFinite(smallestDiff) ? smallestDiff : undefined,
    };
  }

  const rawVtt = await getTranscriptVtt(
    accessToken,
    meetingId,
    String(bestMatch.id),
    joinUrl,
    signal
  );
  if (!rawVtt) {
    return { status: "missing", reason: "empty_transcript_content", meetingId, transcriptId: bestMatch.id };
  }

  const fullTranscriptContent = cleanVttTranscript(rawVtt);
  const analysisTranscriptContent = buildAnalysisTranscriptText(fullTranscriptContent, CHAR_LIMIT);
  const transcriptContent = analysisTranscriptContent || fullTranscriptContent.slice(0, CHAR_LIMIT);

  return {
    status: "found",
    meetingId,
    transcriptId: bestMatch.id,
    transcriptCreatedAt: bestMatch.createdDateTime,
    transcriptContent,
    fullTranscriptContent,
    analysisTranscriptContent,
  };
}
