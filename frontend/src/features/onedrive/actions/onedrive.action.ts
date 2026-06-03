"use server";
import "server-only";
import { revalidatePath } from "next/cache";

import type { Session } from "next-auth";
import { requireDashboardSession } from "@/features/auth/server/session";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
  uploadOneDriveFile,
  updateOneDriveFileContent,
  deleteOneDriveItem,
  renameOneDriveItem,
  ensureOneDriveFolder,
} from "../server/onedrive-service";
import type {
  SyncResult,
  DbMeetingRow,
  OneDriveFile,
} from "../types";
import { APP_CONFIG } from "@/shared/config/constants";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  createOneDriveSyncRun,
  finishOneDriveSyncRun,
} from "@/features/onedrive/server/onedrive-sync-store";
import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import {
  updateTask,
} from "@/features/tasks/server/tasks-service";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/features/meetings/server/meetings-service";
import {
  buildInsightMarkdown,
  buildRawTranscriptMarkdown,
  buildTaskMarkdown,
} from "@/shared/utils/transcript-markdown";
import { cleanVttTranscript } from "@/shared/utils/transcript";
import { toFilenames } from "@/features/meetings/lib/transcript-filenames";
import {
  getTaskById,
  getTasks,
  isActiveTaskStatus,
} from "@/features/tasks/server/tasks-service";

import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptRisk } from "@/features/meetings/lib/transcript-insight-schema";

const TASK_SYNC_CONCURRENCY = 4;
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

function attachSyncRunId(result: SyncResult, runId: number | null): SyncResult {
  return runId ? { ...result, runId } : result;
}

function buildTaskFileName(task: { id: number; meetingSubject: string }) {
  const safeSubject = task.meetingSubject.replace(/[^a-z0-9]/gi, "_").substring(0, 50);
  return `Task_${task.id}_${safeSubject}.md`;
}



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

export async function updateOneDriveFileContentAction(itemId: string, content: string, fileName?: string) {
  const session = await requireDashboardSession();
  try {
    await updateOneDriveFileContent(session.accessToken, itemId, content);

    if (fileName && fileName.startsWith("Task_")) {
      const taskIdMatch = fileName.match(/^Task_(\d+)_/i);
      const taskId = taskIdMatch ? Number(taskIdMatch[1]) : Number.NaN;

      if (Number.isFinite(taskId)) {
        const taskMatch = content.match(/^#\s+Task:\s+(.+)$/m);
        const ownerMatch = content.match(/^\*\*Owner:\*\*\s+(.+)\s*$/m);
        const statusMatch = content.match(/^\*\*Status:\*\*\s+(.+)\s*$/m);
        const deadlineMatch = content.match(/^\*\*Deadline:\*\*\s+(.+)\s*$/m);
        const notesMatch = content.match(/##\s+Notes\n([\s\S]*)$/);

        const taskUpdate: Parameters<typeof updateTask>[1] = {};
        
        if (taskMatch) taskUpdate.task = taskMatch[1].trim();
        
        if (ownerMatch) {
          const owner = ownerMatch[1].trim();
          taskUpdate.owner = owner === "Unassigned" ? null : owner;
        }
        
        if (statusMatch) {
          const statusStr = statusMatch[1].trim().toLowerCase();
          if (statusStr === "open") taskUpdate.status = "open";
          else if (statusStr === "in progress") taskUpdate.status = "in_progress";
          else if (statusStr === "done") taskUpdate.status = "done";
          else if (statusStr === "dismissed") taskUpdate.status = "dismissed";
        }
        
        if (deadlineMatch) {
          const deadline = deadlineMatch[1].trim();
          taskUpdate.deadlineText = deadline === "None" ? null : deadline;
        }
        
        if (notesMatch) {
          taskUpdate.notes = notesMatch[1].trim();
        }

        if (Object.keys(taskUpdate).length > 0) {
          await updateTask(taskId, taskUpdate);
          revalidatePath("/", "layout");
        }
      }
    }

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
 */
export async function syncAllToOneDriveAction(): Promise<SyncResult> {
  const session = await requireDashboardSession();
  const runId = await createOneDriveSyncRun(session.user);

  try {
    const [meetingResult, taskResult] = await Promise.all([
      syncMeetingsToOneDriveAction(),
      syncTasksToOneDriveAction(),
    ]);

    if (!meetingResult.success) {
      const result = attachSyncRunId(meetingResult, runId);
      await finishOneDriveSyncRun(runId, result);
      return result;
    }
    if (!taskResult.success) {
      const result = attachSyncRunId(taskResult, runId);
      await finishOneDriveSyncRun(runId, result);
      return result;
    }

    const result: SyncResult = {
      success: true,
      uploaded: meetingResult.uploaded + taskResult.uploaded,
      skipped: meetingResult.skipped + taskResult.skipped,
      deleted: meetingResult.deleted + taskResult.deleted,
      failed: meetingResult.failed + taskResult.failed,
      ...(runId ? { runId } : {}),
    };

    await finishOneDriveSyncRun(runId, result);
    return result;
  } catch (error) {
    logErrorTrace("syncAllToOneDriveAction failed", error);
    const result = createEmptySyncResult(
      error instanceof Error ? error.message : "Batch sync failed"
    );
    if (runId) {
      result.runId = runId;
    }
    await finishOneDriveSyncRun(runId, result);
    return result;
  }
}

/**
 * Syncs action items assigned to the current user to the "Tasks" folder in OneDrive.
 */
async function syncTasksToOneDriveAction(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const tasks = (await getTasks()).filter((task) =>
      isActiveTaskStatus(task.status)
    );

    await ensureOneDriveFolder(session.accessToken, APP_CONFIG.TASKS_FOLDER);

    const currentFiles = (await listOneDriveFiles(
      session.accessToken,
      APP_CONFIG.TASKS_FOLDER
    )) as OneDriveFile[];
    const currentFilesMap = new Map(currentFiles.map((file) => [file.name, file.id]));

    const expectedNames = new Set<string>();
    let uploaded = 0;
    let skipped = 0;
    let failed = 0;

    await runWithConcurrency(tasks, TASK_SYNC_CONCURRENCY, async (task) => {
      const filename = buildTaskFileName(task);
      expectedNames.add(filename);
      const content = buildTaskMarkdown(task);
      const existingFileId = currentFilesMap.get(filename);

      try {
        if (!existingFileId) {
          await uploadOneDriveFile(
            session.accessToken,
            APP_CONFIG.TASKS_FOLDER,
            filename,
            content
          );
          uploaded += 1;
          return;
        }

        const existingContent = await getOneDriveFileContent(
          session.accessToken,
          existingFileId
        );

        if (existingContent === content) {
          skipped += 1;
          return;
        }

        await updateOneDriveFileContent(session.accessToken, existingFileId, content);
        uploaded += 1;
      } catch (error) {
        failed += 1;
        logErrorTrace("Task sync operation failed", error, {
          taskId: task.id,
          fileName: filename,
        });
      }
    });

    let deleted = 0;
    const orphanedFiles = Array.from(currentFilesMap.entries()).filter(
      ([name]) => !expectedNames.has(name)
    );

    await runWithConcurrency(
      orphanedFiles,
      TASK_SYNC_CONCURRENCY,
      async ([name, id]) => {
        try {
          await deleteOneDriveItem(session.accessToken, id);
          deleted += 1;
        } catch (error) {
          failed += 1;
          logErrorTrace("Failed to delete orphaned task file", error, {
            fileName: name,
            itemId: id,
          });
        }
      }
    );

    return {
      success: true,
      uploaded,
      skipped,
      deleted,
      failed,
    };
  } catch (error) {
    logErrorTrace("syncTasksToOneDriveAction failed", error);
    return createEmptySyncResult("Failed to sync tasks to OneDrive");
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
      `)
      .eq("analysis_status", "completed");

    if (dbError) {
      logErrorTrace("syncMeetingsToOneDriveAction: DB error", dbError);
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
            uploadOneDriveFile(
              session.accessToken,
              APP_CONFIG.ONEDRIVE_FOLDER,
              summary,
              markdown
            )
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
              uploadOneDriveFile(
                session.accessToken,
                APP_CONFIG.TRANSCRIPTS_FOLDER,
                transcript,
                markdown
              )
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
    logErrorTrace("syncMeetingsToOneDriveAction: unexpected error", error);
    return createEmptySyncResult("An unexpected error occurred.");
  }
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
