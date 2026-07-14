"use server";

import { requireDashboardSession } from "@/features/auth/server/session";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import {
  listOneDriveFiles,
  uploadOneDriveFile,
  deleteOneDriveItem,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive-service";
import {
  buildInsightMarkdown,
  buildRawTranscriptMarkdown,
} from "@/shared/utils/transcript-markdown";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import { APP_CONFIG } from "@/shared/config/constants";
import type { DbMeetingRow, OneDriveFile, SyncResult } from "@/features/onedrive/types";
import {
  createEmptySyncResult,
  mapDbRowToInsight,
  fetchRawTranscriptForMeeting,
} from "@/features/onedrive/actions/onedrive-meeting-sync-helpers";

const MEETING_SYNC_CONCURRENCY = 3;

export async function syncMeetingsToOneDrive(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};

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

    if (session.user?.email) query = query.eq("user_email", session.user.email);

    const { data, error: dbError } = await query;
    if (dbError) { logErrorTrace("syncMeetingsToOneDrive: DB error", dbError); return createEmptySyncResult("Failed to fetch analyzed meetings."); }

    const meetings = (data ?? []) as unknown as DbMeetingRow[];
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

    const currentSummaries = (await listOneDriveFiles(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER)) as OneDriveFile[];
    const currentTranscripts = (await listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER)) as OneDriveFile[];

    let uploaded = 0, skipped = 0, deleted = 0, failed = 0;

    const orphanedFiles = [
      ...currentSummaries.filter((f) => !expectedSummaries.has(f.name)).map((f) => ({ file: f, folder: APP_CONFIG.ONEDRIVE_FOLDER })),
      ...currentTranscripts.filter((f) => !expectedTranscripts.has(f.name)).map((f) => ({ file: f, folder: APP_CONFIG.TRANSCRIPTS_FOLDER })),
    ];

    await runWithConcurrency(orphanedFiles, MEETING_SYNC_CONCURRENCY, async ({ file, folder }) => {
      try { await deleteOneDriveItem(session.accessToken, file.id); deleted += 1; }
      catch (error) { failed += 1; logErrorTrace("Failed to delete orphaned meeting file", error, { folder, fileName: file.name, itemId: file.id }); }
    });

    const existingSummaryNames = new Set(currentSummaries.map((f) => f.name));
    const existingTranscriptNames = new Set(currentTranscripts.map((f) => f.name));

    await runWithConcurrency(meetings, MEETING_SYNC_CONCURRENCY, async (meeting: DbMeetingRow) => {
      const { summary, transcript } = toFilenames(meeting.subject, meeting.start_time);
      const needsSummary = !existingSummaryNames.has(summary);
      const needsTranscript = !existingTranscriptNames.has(transcript);

      if (!needsSummary && !needsTranscript) { skipped += 1; return; }

      try {
        const uploadOps: Promise<void>[] = [];

        if (needsSummary) {
          const insight = mapDbRowToInsight(meeting);
          uploadOps.push(uploadOneDriveFile(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summary, buildInsightMarkdown(meeting.subject, meeting.start_time, insight)));
        }

        if (needsTranscript) {
          const rawTranscript = await fetchRawTranscriptForMeeting(session.accessToken, meeting.join_url, meeting.end_time);
          if (rawTranscript) uploadOps.push(uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcript, buildRawTranscriptMarkdown(meeting.subject, meeting.start_time, rawTranscript)));
        }

        if (uploadOps.length > 0) { await Promise.all(uploadOps); uploaded += 1; }
      } catch (error) { failed += 1; logErrorTrace(`syncMeetings: failed for "${meeting.subject}"`, error); }
    });

    return { success: true, uploaded, skipped, deleted, failed };
  } catch (error) {
    logErrorTrace("syncMeetingsToOneDrive: unexpected error", error);
    return createEmptySyncResult("An unexpected error occurred.");
  }
}
