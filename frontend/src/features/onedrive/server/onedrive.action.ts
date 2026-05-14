"use server"
import "server-only";

import { requireDashboardSession } from "@/features/auth/server/session";
import { 
  listOneDriveFiles, 
  getOneDriveFileContent, 
  uploadOneDriveFile, 
  updateOneDriveFileContent,
  deleteOneDriveItem,
  renameOneDriveItem,
  ensureOneDriveFolder 
} from "@/features/onedrive/server/onedrive.service";
import {
  type SyncResult,
  type DbMeetingRow,
  type OneDriveFile
} from "@/features/onedrive/types/onedrive.types";
import { APP_CONFIG } from "@/shared/config/constants";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/features/meetings/server/meetings.service";
import { 
  buildInsightMarkdown, 
  buildRawTranscriptMarkdown,
  buildTaskMarkdown 
} from "@/shared/utils/transcript-markdown";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import { getTaskById, getTasks } from "@/features/tasks/server/tasks.service";
import { MeetingTranscriptInsight } from "@/features/meetings/types/meeting.types";
import type { TranscriptRisk } from "@/features/meetings/lib/transcript-insight.schema";

// â”€â”€â”€ Utilities â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// â”€â”€â”€ Server Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€



export async function getOneDriveFileContentAction(itemId: string, fileName?: string) {
  const session = await requireDashboardSession();
  try {
    let content = await getOneDriveFileContent(session.accessToken, itemId);

    if (!content.trim() && fileName?.startsWith("Task_")) {
      const repairedContent = await rebuildTaskMarkdownIfPossible(
        session.accessToken,
        itemId,
        fileName
      );

      if (repairedContent) {
        content = repairedContent;
      }
    }

    return { success: true, content };
  } catch (error) {
    logErrorTrace("Error fetching OneDrive file content", error);
    return { success: false, error: "Failed to fetch file content" };
  }
}

export async function renameOneDriveItemAction(itemId: string, newName: string) {
  const session = await requireDashboardSession();
  try {
    await renameOneDriveItem(session.accessToken, itemId, newName);
    return { success: true };
  } catch (error) {
    logErrorTrace("Error renaming OneDrive item", error);
    return { success: false, error: "Failed to rename item" };
  }
}

export async function updateOneDriveFileContentAction(itemId: string, content: string) {
  const session = await requireDashboardSession();
  try {
    await updateOneDriveFileContent(session.accessToken, itemId, content);
    return { success: true };
  } catch (error) {
    logErrorTrace("Error updating OneDrive file content", error, { itemId });
    return { success: false, error: "Failed to save file changes" };
  }
}

export async function deleteOneDriveItemAction(itemId: string) {
  const session = await requireDashboardSession();
  try {
    await deleteOneDriveItem(session.accessToken, itemId);
    return { success: true };
  } catch (error) {
    logErrorTrace("Error deleting OneDrive item", error);
    return { success: false, error: "Failed to delete item" };
  }
}

/**
 * Syncs both summaries and raw transcripts for all analyzed meetings to OneDrive.
 * Reconciles DB with OneDrive:
 * 1. Uploads missing files.
 * 2. Deletes orphaned files (those in OneDrive but not in DB).
 */
export async function syncAllToOneDriveAction(): Promise<SyncResult> {
  try {
    const [meetingResult, taskResult] = await Promise.all([
      syncMeetingsToOneDriveAction(),
      syncTasksToOneDriveAction()
    ]);

    if (!meetingResult.success) return meetingResult;
    if (!taskResult.success) return taskResult;

    return {
      success: true,
      uploaded: meetingResult.uploaded + taskResult.uploaded,
      skipped: meetingResult.skipped + taskResult.skipped,
      deleted: meetingResult.deleted + taskResult.deleted,
      failed: meetingResult.failed + taskResult.failed,
    };
  } catch (error) {
    return { 
      success: false, 
      uploaded: 0, 
      skipped: 0, 
      deleted: 0, 
      failed: 0, 
      error: error instanceof Error ? error.message : "Batch sync failed" 
    };
  }
}

/**
 * Syncs all action items from the database to the "Tasks" folder in OneDrive.
 * Performs full reconciliation (uploads missing, deletes orphaned).
 */
export async function syncTasksToOneDriveAction(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const allTasks = await getTasks();
    const userName = (session.user?.name ?? "").toLowerCase();
    
    // Filter tasks to only include those assigned to the logged-in user
    const tasks = allTasks.filter(t => t.owner?.toLowerCase() === userName);

    // 1. Ensure Folder
    await ensureOneDriveFolder(session.accessToken, APP_CONFIG.TASKS_FOLDER);

    // 2. List current files
    const currentFiles = (await listOneDriveFiles(session.accessToken, APP_CONFIG.TASKS_FOLDER)) as OneDriveFile[];
    const currentFilesMap = new Map(currentFiles.map((f) => [f.name, f.id]));

    // 3. Expected files
    const expectedNames = new Set<string>();
    const syncPromises: Promise<void>[] = [];
    let uploaded = 0;
    let skipped = 0;
    let failed = 0;

    for (const t of tasks) {
      // Filename: TaskID_Subject.md (Safe)
      const safeSubject = t.meetingSubject.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
      const filename = `Task_${t.id}_${safeSubject}.md`;
      expectedNames.add(filename);
      const content = buildTaskMarkdown(t);

      const existingFileId = currentFilesMap.get(filename);

      if (!existingFileId) {
        syncPromises.push(
          uploadOneDriveFile(session.accessToken, APP_CONFIG.TASKS_FOLDER, filename, content)
            .then(() => { uploaded++; })
            .catch(err => {
              console.error(`Failed to upload task ${t.id}:`, err);
              failed++;
            })
        );
      } else {
        syncPromises.push(
          getOneDriveFileContent(session.accessToken, existingFileId)
            .then(async (existingContent) => {
              if (existingContent === content) {
                skipped++;
                return;
              }

              await updateOneDriveFileContent(session.accessToken, existingFileId, content);
              uploaded++;
            })
            .catch(err => {
              console.error(`Failed to reconcile task ${t.id}:`, err);
              failed++;
            })
        );
      }
    }

    // 4. Delete orphans
    let deleted = 0;
    const deletePromises: Promise<void>[] = [];
    for (const [name, id] of currentFilesMap.entries()) {
      if (!expectedNames.has(name)) {
        deletePromises.push(
          deleteOneDriveItem(session.accessToken, id)
            .then(() => { deleted++; })
            .catch(err => console.error(`Failed to delete orphaned task ${name}:`, err))
        );
      }
    }

    await Promise.allSettled([...syncPromises, ...deletePromises]);

    return {
      success: true,
      uploaded,
      skipped,
      deleted,
      failed
    };

  } catch (error) {
    logErrorTrace("syncTasksToOneDriveAction failed", error);
    return { 
      success: false, 
      uploaded: 0, 
      skipped: 0, 
      deleted: 0, 
      failed: 0, 
      error: "Failed to sync tasks to OneDrive" 
    };
  }
}

async function syncMeetingsToOneDriveAction(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const supabase = getSupabaseAdmin();

    const { data, error: dbError } = await supabase
      .from("meeting_transcript_insights")
      .select(`
        join_url, subject, start_time, end_time, raw_summary,
        meeting_action_items (task, owner, deadline_text, deadline_iso, notes),
        meeting_key_decisions (decision),
        meeting_follow_up_activities (activity, owner, deadline_text, deadline_iso),
        meeting_speaker_key_points (speaker, point),
        meeting_risk_analysis (risk, severity, owner, mitigation)
      `);

    if (dbError) {
      logErrorTrace("syncMeetingsToOneDriveAction: DB error", dbError);
      return { success: false, uploaded: 0, skipped: 0, deleted: 0, failed: 0, error: "Failed to fetch analyzed meetings." };
    }

    const meetings = (data as unknown as DbMeetingRow[]) ?? [];
    
    // 1. Prepare expected filenames
    const expectedSummaries = new Set<string>();
    const expectedTranscripts = new Set<string>();
    for (const m of meetings) {
      const { summary, transcript } = toFilenames(m.subject, m.start_time);
      expectedSummaries.add(summary);
      expectedTranscripts.add(transcript);
    }

    // 2. Ensure folders & List current files
    await Promise.all([
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER),
      ensureOneDriveFolder(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER),
    ]);

    const currentSummaries = (await listOneDriveFiles(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER)) as OneDriveFile[];
    const currentTranscripts = (await listOneDriveFiles(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER)) as OneDriveFile[];

    let uploaded = 0;
    let skipped = 0;
    let deleted = 0;
    let failed = 0;

    // 3. Cleanup orphaned files
    const deletePromises = [];
    for (const file of currentSummaries) {
      if (!expectedSummaries.has(file.name)) {
        deletePromises.push(deleteOneDriveItem(session.accessToken, file.id));
        deleted++;
      }
    }
    for (const file of currentTranscripts) {
      if (!expectedTranscripts.has(file.name)) {
        deletePromises.push(deleteOneDriveItem(session.accessToken, file.id));
        deleted++;
      }
    }
    await Promise.allSettled(deletePromises);

    // 4. Sync missing files
    const existingSummaryNames = new Set(currentSummaries.map(f => f.name));
    const existingTranscriptNames = new Set(currentTranscripts.map(f => f.name));

    for (const m of meetings) {
      const { summary, transcript } = toFilenames(m.subject, m.start_time);
      const needsSummary = !existingSummaryNames.has(summary);
      const needsTranscript = !existingTranscriptNames.has(transcript);

      if (!needsSummary && !needsTranscript) {
        skipped++;
        continue;
      }

      try {
        const uploadOps = [];
        if (needsSummary) {
          const insight = mapDbRowToInsight(m);
          const md = buildInsightMarkdown(m.subject, m.start_time, insight);
          uploadOps.push(uploadOneDriveFile(session.accessToken, APP_CONFIG.ONEDRIVE_FOLDER, summary, md));
        }

        if (needsTranscript) {
          const rawTranscript = await fetchRawTranscriptForMeeting(session.accessToken, m.join_url, m.end_time);
          if (rawTranscript) {
            const md = buildRawTranscriptMarkdown(m.subject, m.start_time, rawTranscript);
            uploadOps.push(uploadOneDriveFile(session.accessToken, APP_CONFIG.TRANSCRIPTS_FOLDER, transcript, md));
          }
        }

        if (uploadOps.length > 0) {
          await Promise.all(uploadOps);
          uploaded++;
        }
      } catch (err) {
        logErrorTrace(`syncMeetings: failed for "${m.subject}"`, err);
        failed++;
      }
    }

    return { success: true, uploaded, skipped, deleted, failed };
  } catch (error) {
    logErrorTrace("syncMeetingsToOneDriveAction: unexpected error", error);
    return { success: false, uploaded: 0, skipped: 0, deleted: 0, failed: 0, error: "An unexpected error occurred." };
  }
}

/** â”€â”€â”€ Private Helpers for Scalable Architecture â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function normalizeRiskSeverity(severity: string): TranscriptRisk["severity"] {
  if (severity === "High" || severity === "Medium" || severity === "Low") {
    return severity;
  }

  const normalized = severity.toLowerCase();
  if (normalized === "high" || normalized === "medium" || normalized === "low") {
    return (normalized.charAt(0).toUpperCase() + normalized.slice(1)) as TranscriptRisk["severity"];
  }

  return "Medium";
}

function mapDbRowToInsight(m: DbMeetingRow): MeetingTranscriptInsight {
  return {
    speaker_key_points: (m.meeting_speaker_key_points ?? []).map((p) => ({ speaker: p.speaker, point: p.point })),
    action_items: (m.meeting_action_items ?? []).map((a) => ({
      task: a.task,
      owner: a.owner,
      deadline_text: a.deadline_text,
      deadline_iso: a.deadline_iso,
      notes: a.notes,
    })),
    key_decisions: (m.meeting_key_decisions ?? []).map((d) => ({ decision: d.decision })),
    follow_up_activities: (m.meeting_follow_up_activities ?? []).map((f) => ({
      activity: f.activity,
      owner: f.owner,
      deadline_text: f.deadline_text,
      deadline_iso: f.deadline_iso,
    })),
    risk_analysis: (m.meeting_risk_analysis ?? []).map((r) => ({
      risk: r.risk,
      severity: normalizeRiskSeverity(r.severity),
      owner: r.owner,
      mitigation: r.mitigation ?? "",
    })),
    raw_summary: m.raw_summary ?? "",
    raw_transcript: "",
  };
}

async function fetchRawTranscriptForMeeting(accessToken: string, joinUrl: string, endTime: string): Promise<string | null> {
  const onlineMeeting = await getOnlineMeetingByUrl(accessToken, joinUrl).catch(() => null);
  if (!onlineMeeting) return null;

  const transcripts = await getTranscripts(accessToken, onlineMeeting.id).catch(() => []);
  if (transcripts.length === 0) return null;

  const meetingEnd = new Date(endTime).getTime();
  let bestMatch = transcripts[0];
  let smallestDiff = Number.MAX_VALUE;

  for (const t of transcripts) {
    const diff = Math.abs(new Date(t.createdDateTime).getTime() - meetingEnd);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = t;
    }
  }

  const rawVtt = await getTranscriptContent(accessToken, onlineMeeting.id, bestMatch.id).catch(() => null);
  return rawVtt ? cleanVttTranscript(rawVtt) : null;
}

async function rebuildTaskMarkdownIfPossible(
  accessToken: string,
  itemId: string,
  fileName: string
): Promise<string | null> {
  const taskIdMatch = fileName.match(/^Task_(\d+)_/i);
  const taskId = taskIdMatch ? Number(taskIdMatch[1]) : Number.NaN;

  if (!Number.isFinite(taskId)) {
    return null;
  }

  const task = await getTaskById(taskId);
  if (!task) {
    return null;
  }

  const content = buildTaskMarkdown(task);
  await updateOneDriveFileContent(accessToken, itemId, content);
  return content;
}

