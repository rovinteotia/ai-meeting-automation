import "server-only";

import {
  type TranscriptInsight,
} from "@/features/meetings/lib/transcript-insight-schema";
import {
  buildFallbackRawSummary,
  hasInsightContent,
} from "@/features/meetings/lib/transcript-insight-normalization";
import {
  getOnlineMeetingByUrl,
  getTranscriptContent,
  getTranscripts,
} from "@/features/meetings/server/meetings-service";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
  uploadOneDriveFile,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive-service";
import {
  buildInsightMarkdown,
  buildRawTranscriptMarkdown,
} from "@/shared/utils/transcript-markdown";
import {
  getStoredTranscriptInsight,
  markTranscriptInsightFailed,
  markTranscriptInsightProcessing,
  storeTranscriptInsight,
} from "@/features/meetings/server/transcript-insight-store";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import type {
  MeetingTranscript,
  MeetingTranscriptInsight,
} from "@/features/meetings/types";
import { buildTranscriptFallbackInsight } from "@/features/meetings/lib/transcript-fallback";
import { llmEnv } from "@/shared/config/env";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { TRANSCRIPT_SUMMARY_VERSION } from "@/shared/config/schema-versions";
import { APP_CONFIG } from "@/shared/config/constants";
import { buildAnalysisTranscriptText } from "@/features/meetings/lib/raw-transcript";
import { generateBestEffortInsight } from "./transcript-ai-provider";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";

const CHAR_LIMIT = 30_000;
const MAX_TRANSCRIPT_MATCH_WINDOW_MS = 12 * 60 * 60 * 1000;

const ANALYSIS_METADATA = {
  modelName: llmEnv.LLM_MODEL_NAME,
  promptVersion: TRANSCRIPT_SUMMARY_VERSION,
} as const;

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

function getTranscriptQualityNotes(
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

export async function processTranscriptInsight(
  accessToken: string,
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
): Promise<MeetingTranscriptInsight> {
  const cachedInsight = await getStoredTranscriptInsight(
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
    ]);

    return cachedInsightWithTranscript;
  }

  await markTranscriptInsightProcessing({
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
    {
      meetingId: transcriptResult.meetingId,
      transcriptId: transcriptResult.transcriptId,
      joinUrl,
      subject,
      startTime,
      endTime,
      transcriptCreatedAt: transcriptResult.transcriptCreatedAt,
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
  ]);

  return insightWithTranscript;
}

export function extractTranscriptBodyFromMarkdown(markdown: string): string {
  return markdown
    .split(/\\r?\\n/)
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
    .join("\\n")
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
