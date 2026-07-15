import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import TaskModel from "@/server/models/Task";
import InsightModel from "@/server/models/MeetingTranscriptInsight";
import { logErrorTrace } from "@/shared/observability/error-trace";

import type { Task, RawTaskRow, TaskStatus } from "@/features/tasks/types";

const ACTIVE_TASK_STATUSES: TaskStatus[] = ["open", "in_progress"];

// TASK_SELECT is no longer used since we map from Mongoose documents directly

function mapTaskRows(data: any[]): Task[] {
  return data.map((row) => ({
    id: row.id,
    task: row.task,
    owner: row.owner,
    deadlineText: row.deadline_text,
    deadlineIso: row.deadline_iso,
    notes: row.notes,
    status: (row.status as TaskStatus) ?? "open",
    updatedAt: row.updated_at ? row.updated_at.toISOString() : null,
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
    dismissedAt: row.dismissed_at ? row.dismissed_at.toISOString() : null,
    meetingSubject: row.insight?.subject ?? "Unknown Meeting",
    meetingDate: row.insight?.start_time ? new Date(row.insight.start_time).toISOString() : "",
  }));
}

export function isActiveTaskStatus(status: TaskStatus): boolean {
  return ACTIVE_TASK_STATUSES.includes(status);
}

/**
 * Fetches all action items across all meetings, joined with meeting details.
 *
 * @returns {Promise<Task[]>} A list of tasks sorted by ID descending.
 */
export async function getTasks(userEmail: string): Promise<Task[]> {
  try {
    await connectToDatabase();
    
    // Find matching insights for the user
    const insights = await InsightModel.find({ user_email: userEmail }).select('id subject start_time').lean();
    const insightMap = new Map();
    insights.forEach(i => insightMap.set(i.id, i));
    const insightIds = insights.map((i: any) => i.id);

    // Fetch tasks belonging to those insights
    const tasks = await TaskModel.find({ insight: { $in: insightIds } })
      .sort({ id: -1 })
      .lean();

    const data = tasks.map((task: any) => {
      task.insight = insightMap.get(task.insight);
      return task;
    });

    return mapTaskRows(data);
  } catch (error) {
    logErrorTrace("Failed to fetch tasks", error);
    return [];
  }
}

export async function getActiveTasks(userEmail: string): Promise<Task[]> {
  const tasks = await getTasks(userEmail);
  return tasks.filter((task) => isActiveTaskStatus(task.status));
}

export async function getTaskById(taskId: number, userEmail?: string): Promise<Task | null> {
  try {
    await connectToDatabase();
    
    const task: any = await TaskModel.findOne({ id: taskId }).lean();
    if (!task) return null;

    const insight: any = await InsightModel.findOne({ id: task.insight }).select('id subject start_time user_email').lean();
    if (!insight) return null;

    if (userEmail && insight.user_email !== userEmail) {
      return null;
    }

    task.insight = insight;
    return mapTaskRows([task])[0] ?? null;
  } catch (error) {
    logErrorTrace("Failed to fetch task by id", error, { taskId });
    return null;
  }
}

export async function updateTask(
  taskId: number,
  input: {
    task?: string;
    owner?: string | null;
    deadlineText?: string | null;
    deadlineIso?: string | null;
    notes?: string | null;
    status?: TaskStatus;
  }
): Promise<Task | null> {
  try {
    await connectToDatabase();

    const statusPatch: any =
      input.status === "done"
        ? { completed_at: new Date(), dismissed_at: null }
        : input.status === "dismissed"
          ? { dismissed_at: new Date(), completed_at: null }
          : input.status
            ? { completed_at: null, dismissed_at: null }
            : {};

    const updatePayload = {
      ...(input.task !== undefined ? { task: input.task } : {}),
      ...(input.owner !== undefined ? { owner: input.owner } : {}),
      ...(input.deadlineText !== undefined ? { deadline_text: input.deadlineText } : {}),
      ...(input.deadlineIso !== undefined ? { deadline_iso: input.deadlineIso } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...statusPatch,
    };

    const task: any = await TaskModel.findOneAndUpdate(
      { id: taskId },
      { $set: updatePayload },
      { returnDocument: 'after' }
    ).lean();

    if (!task) return null;

    const insight: any = await InsightModel.findOne({ id: task.insight }).select('subject start_time').lean();
    task.insight = insight;

    return mapTaskRows([task])[0] ?? null;
  } catch (error) {
    logErrorTrace("Failed to update task", error, { taskId });
    throw error;
  }
}
