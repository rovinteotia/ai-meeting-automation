import "server-only";

import { type TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";
import {
  buildFallbackRawSummary,
  hasInsightContent,
} from "@/features/meetings/lib/transcript-insight-normalization";
import {
  uploadOneDriveFile,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive-service";
import { publishTranscriptToOneNote } from "@/features/onenote/server/onenote-transcript-service";
import { buildInsightMarkdown, buildRawTranscriptMarkdown } from "@/shared/utils/transcript-markdown";
import {
  getStoredTranscriptInsight,
  markTranscriptInsightFailed,
  markTranscriptInsightProcessing,
  storeTranscriptInsight,
} from "@/features/meetings/server/transcript-insight-store";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import { buildTranscriptFallbackInsight } from "@/features/meetings/lib/transcript-fallback";
import { llmEnv } from "@/shared/config/env";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { TRANSCRIPT_SUMMARY_VERSION } from "@/shared/config/schema-versions";
import { APP_CONFIG } from "@/shared/config/constants";
import { generateBestEffortInsight } from "./transcript-ai-provider";
import { fetchMeetingTranscript, getTranscriptQualityNotes } from "./transcript-fetcher";

// Re-export for external consumers
export { fetchMeetingTranscript, getTranscriptQualityNotes } from "./transcript-fetcher";
export { fetchInsightById, extractTranscriptBodyFromMarkdown } from "./transcript-db";

const ANALYSIS_METADATA = {
  modelName: llmEnv.LLM_MODEL_NAME,
  promptVersion: TRANSCRIPT_SUMMARY_VERSION,
} as const;

export async function processTranscriptInsight(
  accessToken: string,
  userEmail: string,
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
): Promise<MeetingTranscriptInsight> {
  const cachedInsight = await getStoredTranscriptInsight(
    userEmail,
    joinUrl,
    startTime,
    endTime,
    TRANSCRIPT_SUMMARY_VERSION
  );

  if (cachedInsight && hasInsightContent(cachedInsight)) {
    const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
    const dateSlug = new Date(startTime).toISOString().slice(0, 10);

    const summaryFilename = `${safeSubject}_${dateSlug}_Summary.md`;
    const transcriptFilename = `${safeSubject}_${dateSlug}_Transcript.md`;
    const transcriptResult = await fetchMeetingTranscript(accessToken, joinUrl, endTime);

    const cachedInsightWithTranscript: MeetingTranscriptInsight = {
      speaker_key_points: cachedInsight.speaker_key_points,
      action_items: cachedInsight.action_items,
      key_decisions: cachedInsight.key_decisions,
      follow_up_activities: cachedInsight.follow_up_activities,
      risk_analysis: cachedInsight.risk_analysis,
      raw_summary: cachedInsight.raw_summary,
      raw_transcript: transcriptResult?.fullTranscriptContent ?? "",
    };

    const summaryMarkdown = buildInsightMarkdown(subject, startTime, cachedInsightWithTranscript);
    const rawTranscriptMarkdown = transcriptResult
      ? buildRawTranscriptMarkdown(subject, startTime, transcriptResult.fullTranscriptContent)
      : null;

    await Promise.allSettled([
      ensureOneDriveFolder(accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      ensureOneDriveFolder(accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
    ]);

    await Promise.allSettled([
      uploadOneDriveFile(accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summaryFilename, summaryMarkdown),
      rawTranscriptMarkdown
        ? uploadOneDriveFile(accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcriptFilename, rawTranscriptMarkdown)
        : Promise.resolve(),
      publishTranscriptToOneNote(accessToken, "Daily", subject, summaryMarkdown)
    ]);

    return cachedInsightWithTranscript;
  }

  await markTranscriptInsightProcessing({
    userEmail,
    joinUrl,
    subject,
    startTime,
    endTime,
    ...ANALYSIS_METADATA,
  });

  const transcriptResult = await fetchMeetingTranscript(accessToken, joinUrl, endTime);

  if (!transcriptResult) {
    const message =
      "No transcript found for this meeting. Was it recorded and transcribed in Microsoft Teams?";
    await markTranscriptInsightFailed({
      userEmail,
      joinUrl,
      subject,
      startTime,
      endTime,
      error: message,
      ...ANALYSIS_METADATA,
    });
    throw new Error(message);
  }

  const fallbackInsight = buildTranscriptFallbackInsight(subject, transcriptResult.fullTranscriptContent);
  let normalizedInsight: TranscriptInsight = fallbackInsight;
  const transcriptQualityNotes = getTranscriptQualityNotes(
    transcriptResult.fullTranscriptContent,
    transcriptResult.analysisTranscriptContent
  );

  try {
    const generatedInsight = await generateBestEffortInsight(
      subject,
      startTime,
      endTime,
      transcriptResult.transcriptContent,
      transcriptQualityNotes
    );
    if (generatedInsight) {
      normalizedInsight = {
        ...generatedInsight,
        raw_summary:
          generatedInsight.raw_summary ||
          buildFallbackRawSummary({
            subject,
            speaker_key_points: generatedInsight.speaker_key_points,
            action_items: generatedInsight.action_items,
            key_decisions: generatedInsight.key_decisions,
            follow_up_activities: generatedInsight.follow_up_activities,
            risk_analysis: generatedInsight.risk_analysis,
          }),
      };
    }
  } catch (generationError) {
    logErrorTrace("Transcript AI generation failed; using transcript fallback", generationError);
  }

  await storeTranscriptInsight(
    userEmail,
    {
      meetingId: transcriptResult.meetingId,
      transcriptId: transcriptResult.transcriptId,
      joinUrl,
      subject,
      startTime,
      endTime,
      transcriptCreatedAt: transcriptResult.transcriptCreatedAt,
      analysis_status: "completed",
      speaker_key_points: normalizedInsight.speaker_key_points,
      action_items: normalizedInsight.action_items,
      key_decisions: normalizedInsight.key_decisions,
      follow_up_activities: normalizedInsight.follow_up_activities,
      risk_analysis: normalizedInsight.risk_analysis,
      raw_summary: normalizedInsight.raw_summary,
    },
    TRANSCRIPT_SUMMARY_VERSION,
    ANALYSIS_METADATA
  );

  const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
  const dateSlug = new Date(startTime).toISOString().slice(0, 10);

  const summaryFilename = `${safeSubject}_${dateSlug}_Summary.md`;
  const transcriptFilename = `${safeSubject}_${dateSlug}_Transcript.md`;

  const insightWithTranscript: MeetingTranscriptInsight = {
    ...normalizedInsight,
    raw_transcript: transcriptResult.fullTranscriptContent,
  };

  const summaryMarkdown = buildInsightMarkdown(subject, startTime, insightWithTranscript);
  const rawTranscriptMarkdown = buildRawTranscriptMarkdown(subject, startTime, transcriptResult.fullTranscriptContent);

  await Promise.allSettled([
    ensureOneDriveFolder(accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
    ensureOneDriveFolder(accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
  ]);

  await Promise.allSettled([
    uploadOneDriveFile(accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summaryFilename, summaryMarkdown),
    uploadOneDriveFile(accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcriptFilename, rawTranscriptMarkdown),
    publishTranscriptToOneNote(accessToken, "Daily", subject, summaryMarkdown)
  ]);

  return insightWithTranscript;
}


