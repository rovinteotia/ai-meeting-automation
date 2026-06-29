"use server";

import { requireDashboardSession } from "@/features/auth/server/session";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
  uploadOneDriveFile,
  deleteOneDriveItem,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive-service";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/features/meetings/server/meetings-service";
import {
  buildInsightMarkdown,
  buildRawTranscriptMarkdown,
} from "@/shared/utils/transcript-markdown";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import { APP_CONFIG } from "@/shared/config/constants";
import type { DbMeetingRow, OneDriveFile, SyncResult } from "@/features/onedrive/types";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptRisk } from "@/features/meetings/lib/transcript-insight-schema";

const MEETING_SYNC_CONCURRENCY = 3;

function createEmptySyncResult(error?: string): SyncResult {
  return {
    success: false,
    uploaded: 0,
    skipped: 0,
    deleted: 0,
    failed: 0,
    error,
  };
}

function normalizeRiskSeverity(severity: string): TranscriptRisk["severity"] {
  if (severity === "High" || severity === "Medium" || severity === "Low") {
    return severity;
  }

  const normalized = severity.toLowerCase();
  if (normalized === "high" || normalized === "medium" || normalized === "low") {
    return (normalized.charAt(0).toUpperCase() +
      normalized.slice(1)) as TranscriptRisk["severity"];
  }

  return "Medium";
}

function mapDbRowToInsight(meeting: DbMeetingRow): MeetingTranscriptInsight {
  return {
    speaker_key_points: (meeting.meeting_speaker_key_points ?? []).map((point) => ({
      speaker: point.speaker,
      point: point.point,
    })),
    action_items: (meeting.meeting_action_items ?? []).map((item) => ({
      task: item.task,
      owner: item.owner,
      deadline_text: item.deadline_text,
      deadline_iso: item.deadline_iso,
      notes: item.notes,
    })),
    key_decisions: (meeting.meeting_key_decisions ?? []).map((decision) => ({
      decision: decision.decision,
    })),
    follow_up_activities: (meeting.meeting_follow_up_activities ?? []).map((activity) => ({
      activity: activity.activity,
      owner: activity.owner,
      deadline_text: activity.deadline_text,
      deadline_iso: activity.deadline_iso,
    })),
    risk_analysis: (meeting.meeting_risk_analysis ?? []).map((risk) => ({
      risk: risk.risk,
      severity: normalizeRiskSeverity(risk.severity),
      owner: risk.owner,
      mitigation: risk.mitigation ?? "",
    })),
    raw_summary: meeting.raw_summary ?? "",
    raw_transcript: "",
  };
}

async function fetchRawTranscriptForMeeting(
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
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = transcript;
    }
  }

  const rawVtt = await getTranscriptContent(
    accessToken,
    onlineMeeting.id,
    bestMatch.id
  ).catch(() => null);

  return rawVtt ? cleanVttTranscript(rawVtt) : null;
}

export async function syncMeetingsToOneDrive(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from("meeting_transcript_insights")
      .select(`
        join_url, subject, start_time, end_time, raw_summary,
        meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
        meeting_key_decisions (decision),
        meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
        meeting_speaker_key_points (speaker, point),
        meeting_risk_analysis (risk, severity, owner, mitigation)
      `)
      .eq("analysis_status", "completed");

    if (session.user?.email) {
      query = query.eq("user_email", session.user.email);
    }

    const { data, error: dbError } = await query;

    if (dbError) {
      logErrorTrace("syncMeetingsToOneDrive: DB error", dbError);
      return createEmptySyncResult("Failed to fetch analyzed meetings.");
    }

    const meetings = (data as unknown as DbMeetingRow[]) ?? [];
    const expectedSummaries = new Set<string>();
    const expectedTranscripts = new Set<string>();

    for (const meeting of meetings) {
      const { summary, transcript } = toFilenames(meeting.subject, meeting.start_time);
      expectedSummaries.add(summary);
      expectedTranscripts.add(transcript);
    }

    await Promise.all([
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
    ]);

    const currentSummaries = (await listOneDriveFiles(
      session.accessToken,
      APP_CONFIG.ONEDRIVE_FOLDER
    )) as OneDriveFile[];

    const currentTranscripts = (await listOneDriveFiles(
      session.accessToken,
      APP_CONFIG.TRANSCRIPTS_FOLDER
    )) as OneDriveFile[];

    let uploaded = 0;
    let skipped = 0;
    let deleted = 0;
    let failed = 0;

    const orphanedFiles = [
      ...currentSummaries
        .filter((file) => !expectedSummaries.has(file.name))
        .map((file) => ({ file, folder: APP_CONFIG.ONEDRIVE_FOLDER })),
      ...currentTranscripts
        .filter((file) => !expectedTranscripts.has(file.name))
        .map((file) => ({ file, folder: APP_CONFIG.TRANSCRIPTS_FOLDER })),
    ];

    await runWithConcurrency(
      orphanedFiles,
      MEETING_SYNC_CONCURRENCY,
      async ({ file, folder }) => {
        try {
          await deleteOneDriveItem(session.accessToken, file.id);
          deleted += 1;
        } catch (error) {
          failed += 1;
          logErrorTrace("Failed to delete orphaned meeting file", error, {
            folder,
            fileName: file.name,
            itemId: file.id,
          });
        }
      }
    );

    const existingSummaryNames = new Set(currentSummaries.map((file) => file.name));
    const existingTranscriptNames = new Set(currentTranscripts.map((file) => file.name));

    await runWithConcurrency(meetings, MEETING_SYNC_CONCURRENCY, async (meeting) => {
      const { summary, transcript } = toFilenames(meeting.subject, meeting.start_time);
      const needsSummary = !existingSummaryNames.has(summary);
      const needsTranscript = !existingTranscriptNames.has(transcript);

      if (!needsSummary && !needsTranscript) {
        skipped += 1;
        return;
      }

      try {
        const uploadOps: Promise<void>[] = [];

        if (needsSummary) {
          const insight = mapDbRowToInsight(meeting);
          const markdown = buildInsightMarkdown(meeting.subject, meeting.start_time, insight);
          uploadOps.push(
            uploadOneDriveFile(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summary, markdown)
          );
        }

        if (needsTranscript) {
          const rawTranscript = await fetchRawTranscriptForMeeting(
            session.accessToken,
            meeting.join_url,
            meeting.end_time
          );

          if (rawTranscript) {
            const markdown = buildRawTranscriptMarkdown(
              meeting.subject,
              meeting.start_time,
              rawTranscript
            );
            uploadOps.push(
              uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcript, markdown)
            );
          }
        }

        if (uploadOps.length > 0) {
          await Promise.all(uploadOps);
          uploaded += 1;
        }
      } catch (error) {
        failed += 1;
        logErrorTrace(`syncMeetings: failed for "${meeting.subject}"`, error);
      }
    });

    return { success: true, uploaded, skipped, deleted, failed };
  } catch (error) {
    logErrorTrace("syncMeetingsToOneDrive: unexpected error", error);
    return createEmptySyncResult("An unexpected error occurred.");
  }
}
