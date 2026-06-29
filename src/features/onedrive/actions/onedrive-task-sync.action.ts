"use server";

import { requireDashboardSession } from "@/features/auth/server/session";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import {
  listOneDriveFiles,
  getOneDriveFileContent,
  uploadOneDriveFile,
  updateOneDriveFileContent,
  deleteOneDriveItem,
  ensureOneDriveFolder,
} from "@/features/onedrive/server/onedrive-service";
import { buildTaskMarkdown } from "@/shared/utils/transcript-markdown";
import { APP_CONFIG } from "@/shared/config/constants";
import { getTasks, isActiveTaskStatus } from "@/features/tasks/server/tasks-service";
import type { OneDriveFile, SyncResult } from "@/features/onedrive/types";

const TASK_SYNC_CONCURRENCY = 4;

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

function buildTaskFileName(task: { id: number; meetingSubject: string }): string {
  const safeSubject = task.meetingSubject.replace(/[^a-z0-9]/gi, "_").substring(0, 50);
  return `Task_${task.id}_${safeSubject}.md`;
}

export async function syncTasksToOneDrive(): Promise<SyncResult> {
  try {
    const session = await requireDashboardSession();
    const userEmail = session.user?.email;

    if (!userEmail) {
      return createEmptySyncResult("User email is required for task sync");
    }

    const tasks = (await getTasks(userEmail)).filter((task) => isActiveTaskStatus(task.status));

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

    return { success: true, uploaded, skipped, deleted, failed };
  } catch (error) {
    logErrorTrace("syncTasksToOneDrive failed", error);
    return createEmptySyncResult("Failed to sync tasks to OneDrive");
  }
}
