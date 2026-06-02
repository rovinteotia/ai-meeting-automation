"use server";
import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireDashboardSession } from "@/features/auth/server/session";
import { buildTaskAssigneeIdentity, taskMatchesAssignee } from "@/features/tasks/lib/task-assignee";
import { getTaskById, updateTask } from "@/features/tasks/server/tasks-service";
import type { Task, TaskStatus } from "@/features/tasks/types";
import { ROUTES } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";

const TASK_STATUSES = ["open", "in_progress", "done", "dismissed"] as const;

const updateTaskSchema = z.object({
  id: z.number().int().positive(),
  task: z.string().trim().min(3, "Task must be at least 3 characters.").max(500),
  owner: z.string().trim().max(120).nullable(),
  deadlineText: z.string().trim().max(120).nullable(),
  deadlineIso: z.string().trim().max(80).nullable(),
  notes: z.string().trim().max(1000).nullable(),
  status: z.enum(TASK_STATUSES),
});

const updateTaskStatusSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(TASK_STATUSES),
});

type TaskActionResult =
  | { success: true; task: Task }
  | { success: false; error: string };

function emptyToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

async function assertEditableTask(
  taskId: number
): Promise<{ existingTask: Task } | { error: string }> {
  const session = await requireDashboardSession();
  const existingTask = await getTaskById(taskId);

  if (!existingTask) {
    return { error: "Task not found." as const };
  }

  const assignee = buildTaskAssigneeIdentity(session.user);
  if (!taskMatchesAssignee(existingTask.owner, assignee)) {
    return { error: "You can only update tasks assigned to you." as const };
  }

  return { existingTask };
}

function revalidateTaskSurfaces() {
  revalidatePath(ROUTES.TASKS);
  revalidatePath(ROUTES.DASHBOARD);
  revalidatePath(ROUTES.ONEDRIVE);
}

export async function updateTaskAction(input: unknown): Promise<TaskActionResult> {
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task update.",
    };
  }

  try {
    const editable = await assertEditableTask(parsed.data.id);
    if ("error" in editable) {
      return { success: false, error: editable.error };
    }

    const updatedTask = await updateTask(parsed.data.id, {
      task: parsed.data.task,
      owner: emptyToNull(parsed.data.owner),
      deadlineText: emptyToNull(parsed.data.deadlineText),
      deadlineIso: emptyToNull(parsed.data.deadlineIso),
      notes: emptyToNull(parsed.data.notes),
      status: parsed.data.status as TaskStatus,
    });

    if (!updatedTask) {
      return { success: false, error: "Task could not be updated." };
    }

    revalidateTaskSurfaces();
    return { success: true, task: updatedTask };
  } catch (error) {
    logErrorTrace("updateTaskAction failed", error);
    return { success: false, error: "Failed to update task." };
  }
}

export async function updateTaskStatusAction(input: unknown): Promise<TaskActionResult> {
  const parsed = updateTaskStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task status.",
    };
  }

  try {
    const editable = await assertEditableTask(parsed.data.id);
    if ("error" in editable) {
      return { success: false, error: editable.error };
    }

    const updatedTask = await updateTask(parsed.data.id, {
      status: parsed.data.status as TaskStatus,
    });

    if (!updatedTask) {
      return { success: false, error: "Task status could not be updated." };
    }

    revalidateTaskSurfaces();
    return { success: true, task: updatedTask };
  } catch (error) {
    logErrorTrace("updateTaskStatusAction failed", error);
    return { success: false, error: "Failed to update task status." };
  }
}
