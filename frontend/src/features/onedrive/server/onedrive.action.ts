"use server"

import { requireDashboardSession } from "@/features/auth/server/session";
import { listOneDriveFiles, getOneDriveFileContent, uploadOneDriveFile } from "@/features/onedrive/server/onedrive.service";
import { APP_CONFIG } from "@/config/constants";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/features/meetings/server/meetings.service";
import { cleanVttTranscript } from "@/shared/utils/transcript";

// ─── Types ────────────────────────────────────────────────────────────────────

type AnalyzedMeetingRow = {
  join_url: string;
  subject: string;
  end_time: string;
  start_time: string;
};

// ─── Utilities ────────────────────────────────────────────────────────────────

/**
 * Builds a Markdown file of raw transcript lines for OneDrive archival.
 * Each line is preserved as-is (already cleaned by cleanVttTranscript).
 */
function buildRawTranscriptMarkdown(subject: string, startTime: string, rawTranscript: string): string {
  const lines = rawTranscript.split(/\r?\n/).filter(Boolean);
  const date = new Date(startTime).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });

  let md = `# Raw Transcript: ${subject}\n\n`;
  md += `**Date:** ${date}\n\n`;
  md += `---\n\n`;

  if (lines.length === 0) {
    md += `_No transcript content available._\n`;
  } else {
    for (const line of lines) {
      md += `${line}\n\n`;
    }
  }

  return md;
}

/** Sanitizes a meeting subject + date into a safe `.md` filename. */
function toTranscriptFilename(subject: string, startTime: string): string {
  const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
  const date = new Date(startTime).toISOString().slice(0, 10);
  return `${safeSubject}_${date}_Transcript.md`;
}

// ─── Server Actions ───────────────────────────────────────────────────────────

export async function getOneDriveFilesAction() {
  const session = await requireDashboardSession();
  try {
    const files = await listOneDriveFiles(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER);
    return { success: true, files };
  } catch (error) {
    logErrorTrace("Error fetching OneDrive files", error);
    return { success: false, error: "Failed to fetch OneDrive files" };
  }
}

export async function getOneDriveFileContentAction(itemId: string) {
  const session = await requireDashboardSession();
  try {
    const content = await getOneDriveFileContent(session.accessToken, itemId);
    return { success: true, content };
  } catch (error) {
    logErrorTrace("Error fetching OneDrive file content", error);
    return { success: false, error: "Failed to fetch file content" };
  }
}

/**
 * Uploads a raw transcript string directly to the OneDrive Transcripts folder.
 * Called automatically from generateTranscriptAction — exported so it can also
 * be triggered manually when needed.
 */
export async function uploadRawTranscriptAction(
  subject: string,
  startTime: string,
  rawTranscriptContent: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireDashboardSession();
    const filename = toTranscriptFilename(subject, startTime);
    const markdown = buildRawTranscriptMarkdown(subject, startTime, rawTranscriptContent);
    await uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, filename, markdown);
    return { success: true };
  } catch (error) {
    logErrorTrace("uploadRawTranscriptAction failed", error);
    return { success: false, error: "Failed to upload transcript to OneDrive." };
  }
}

/**
 * Syncs raw transcripts for all analyzed meetings to the OneDrive "Transcripts" folder.
 *
 * Strategy:
 * - Checks which meetings already have a file in OneDrive (skips those).
 * - For remaining meetings, re-fetches the live transcript from Microsoft Teams.
 * - Note: Teams only keeps transcripts for a limited period. Meetings older than
 *   that window will be counted as "unavailable" (not a bug — re-analyze to re-upload).
 */
export async function syncTranscriptsToOneDriveAction(): Promise<{
  success: boolean;
  uploaded: number;
  skipped: number;
  unavailable: number;
  failed: number;
  error?: string;
}> {
  try {
    const session = await requireDashboardSession();
    const supabase = getSupabaseAdmin();

    // 1. Fetch all analyzed meetings from the database
    const { data, error: dbError } = await supabase
      .from("meeting_transcript_insights")
      .select("join_url, subject, end_time, start_time")
      .order("created_at", { ascending: false });

    if (dbError) {
      logErrorTrace("syncTranscriptsToOneDriveAction: DB error", dbError);
      return { success: false, uploaded: 0, skipped: 0, unavailable: 0, failed: 0, error: "Failed to fetch analyzed meetings." };
    }

    const meetings = (data ?? []) as AnalyzedMeetingRow[];

    if (meetings.length === 0) {
      return { success: true, uploaded: 0, skipped: 0, unavailable: 0, failed: 0 };
    }

    // 2. Check which files already exist in the Transcripts folder on OneDrive
    const existingFiles = await listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER);
    const existingNames = new Set(
      (existingFiles as { name?: string }[]).map((f) => f.name ?? "")
    );

    let uploaded = 0;
    let skipped = 0;
    let unavailable = 0;
    let failed = 0;

    // 3. Process sequentially to respect Graph API rate limits
    for (const meeting of meetings) {
      const filename = toTranscriptFilename(meeting.subject, meeting.start_time);

      if (existingNames.has(filename)) {
        skipped++;
        continue;
      }

      try {
        // Re-fetch the live Teams transcript. This may not exist for older meetings.
        const onlineMeeting = await getOnlineMeetingByUrl(session.accessToken, meeting.join_url);
        if (!onlineMeeting) {
          unavailable++;
          continue;
        }

        const meetingId = String(onlineMeeting.id);
        const transcripts = await getTranscripts(session.accessToken, meetingId);

        if (transcripts.length === 0) {
          unavailable++;
          continue;
        }

        // Pick the transcript closest to the meeting end time
        const meetingEnd = new Date(meeting.end_time).getTime();
        let bestMatch: Record<string, unknown> | null = null;
        let smallestDiff = Number.POSITIVE_INFINITY;

        for (const t of transcripts) {
          if (!t.createdDateTime) continue;
          const diff = Math.abs(new Date(String(t.createdDateTime)).getTime() - meetingEnd);
          if (diff < smallestDiff) { smallestDiff = diff; bestMatch = t; }
        }

        if (!bestMatch) { unavailable++; continue; }

        const rawVtt = await getTranscriptContent(session.accessToken, meetingId, String(bestMatch.id));
        if (!rawVtt) { unavailable++; continue; }

        const cleanedTranscript = cleanVttTranscript(rawVtt);
        const markdown = buildRawTranscriptMarkdown(meeting.subject, meeting.start_time, cleanedTranscript);

        await uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, filename, markdown);
        uploaded++;
      } catch (err) {
        logErrorTrace(`syncTranscriptsToOneDriveAction: failed for "${meeting.subject}"`, err);
        failed++;
      }
    }

    return { success: true, uploaded, skipped, unavailable, failed };
  } catch (error) {
    logErrorTrace("syncTranscriptsToOneDriveAction: unexpected error", error);
    return { success: false, uploaded: 0, skipped: 0, unavailable: 0, failed: 0, error: "An unexpected error occurred." };
  }
}
