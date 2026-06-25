"use server";

import { revalidatePath } from "next/cache";
import { requireDashboardSession } from "@/features/auth/server/session";
import {
  getOneDriveFileContent,
  updateOneDriveFileContent,
  deleteOneDriveItem,
  renameOneDriveItem,
} from "../server/onedrive-service";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  createOneDriveSyncRun,
  finishOneDriveSyncRun,
} from "@/features/onedrive/server/onedrive-sync-store";
import { updateTask } from "@/features/tasks/server/tasks-service";
import { getTaskById } from "@/features/tasks/server/tasks-service";
import { buildTaskMarkdown } from "@/shared/utils/transcript-markdown";
import { syncMeetingsToOneDrive } from "@/features/onedrive/actions/onedrive-meeting-sync.action";
import { syncTasksToOneDrive } from "@/features/onedrive/actions/onedrive-task-sync.action";
import type { SyncResult } from "../types";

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

export async function updateOneDriveFileContentAction(
  itemId: string,
  content: string,
  fileName?: string
) {
  const session = await requireDashboardSession();
  try {
    await updateOneDriveFileContent(session.accessToken, itemId, content);

    if (fileName && fileName.startsWith("Task_")) {
      await syncTaskFieldsFromMarkdown(taskId(fileName), content);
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
      syncMeetingsToOneDrive(),
      syncTasksToOneDrive(),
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

// ─── Private helpers ──────────────────────────────────────────────────────────

function taskId(fileName: string): number {
  const match = fileName.match(/^Task_(\d+)_/i);
  return match ? Number(match[1]) : Number.NaN;
}

async function syncTaskFieldsFromMarkdown(id: number, content: string): Promise<void> {
  if (!Number.isFinite(id)) return;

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
    await updateTask(id, taskUpdate);
    revalidatePath("/", "layout");
  }
}

async function rebuildTaskMarkdownIfPossible(
  accessToken: string,
  itemId: string,
  fileName: string
): Promise<string | null> {
  const id = taskId(fileName);
  if (!Number.isFinite(id)) return null;

  const task = await getTaskById(id);
  if (!task) return null;

  const content = buildTaskMarkdown(task);
  await updateOneDriveFileContent(accessToken, itemId, content);
  return content;
}
