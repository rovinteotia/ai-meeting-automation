import {
  getOnlineMeetingByUrl,
  getTranscriptContent,
  getTranscripts,
} from "@/features/meetings/server/meetings-service";
import type { MeetingTranscript } from "@/features/meetings/types";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { buildAnalysisTranscriptText } from "@/features/meetings/lib/raw-transcript";

const CHAR_LIMIT = 30_000;
const MAX_TRANSCRIPT_MATCH_WINDOW_MS = 12 * 60 * 60 * 1000;

export async function fetchMeetingTranscript(
  accessToken: string,
  joinUrl: string,
  endTime: string
): Promise<{
  meetingId: string;
  transcriptId: string;
  transcriptCreatedAt: string | null;
  transcriptContent: string;
  fullTranscriptContent: string;
  analysisTranscriptContent: string;
} | null> {
  const onlineMeeting = await getOnlineMeetingByUrl(accessToken, joinUrl);
  if (!onlineMeeting) {
    return null;
  }

  const teamsMeetingId = String(onlineMeeting.id);
  const transcripts = await getTranscripts(accessToken, teamsMeetingId);
  if (transcripts.length === 0) {
    return null;
  }

  const meetingEnd = new Date(endTime).getTime();
  let bestMatch: MeetingTranscript | null = null;
  let smallestDiff = Number.POSITIVE_INFINITY;

  for (const transcript of transcripts) {
    if (!transcript.createdDateTime) {
      continue;
    }

    const createdTime = new Date(transcript.createdDateTime).getTime();
    const diff = Math.abs(createdTime - meetingEnd);

    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = transcript;
    }
  }

  if (!bestMatch || smallestDiff > MAX_TRANSCRIPT_MATCH_WINDOW_MS) {
    return null;
  }

  const rawVtt = await getTranscriptContent(
    accessToken,
    teamsMeetingId,
    String(bestMatch.id)
  );

  if (!rawVtt) {
    return null;
  }

  const fullTranscriptContent = cleanVttTranscript(rawVtt);
  const analysisTranscriptContent = buildAnalysisTranscriptText(fullTranscriptContent, CHAR_LIMIT);
  const transcriptContent =
    analysisTranscriptContent.length > 0
      ? analysisTranscriptContent
      : fullTranscriptContent.length > CHAR_LIMIT
        ? fullTranscriptContent.slice(0, CHAR_LIMIT)
        : fullTranscriptContent;

  return {
    meetingId: teamsMeetingId,
    transcriptId: bestMatch.id,
    transcriptCreatedAt: bestMatch.createdDateTime,
    transcriptContent,
    fullTranscriptContent,
    analysisTranscriptContent,
  };
}

export function getTranscriptQualityNotes(
  fullTranscriptContent: string,
  analysisTranscriptContent: string
): string {
  const fullLineCount = fullTranscriptContent.split(/\r?\n/).filter(Boolean).length;
  const refinedLineCount = analysisTranscriptContent.split(/\r?\n/).filter(Boolean).length;
  const compression = fullTranscriptContent.length > 0
    ? Math.round((analysisTranscriptContent.length / fullTranscriptContent.length) * 100)
    : 0;

  return `Raw transcript lines: ${fullLineCount}. Refined analysis lines: ${refinedLineCount}. Refined transcript size is approximately ${compression}% of the cleaned raw transcript after removing low-signal fragments.`;
}
