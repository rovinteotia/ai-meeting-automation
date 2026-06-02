import "server-only";
import type { Session } from "next-auth";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import {
  buildTaskAssigneeIdentity,
} from "@/features/tasks/lib/task-assignee";
import { logErrorTrace } from "@/shared/observability/error-trace";

import type { Task, RawTaskRow, TaskStatus } from "@/features/tasks/types";

const ACTIVE_TASK_STATUSES: TaskStatus[] = ["open", "in_progress"];

const TASK_SELECT = `
  id,
  task,
  owner,
  deadline_text,
  deadline_iso,
  notes,
  status,
  updated_at,
  completed_at,
  dismissed_at,
  insight:meeting_transcript_insights (
    subject,
    start_time
  )
`;

function mapTaskRows(data: RawTaskRow[]): Task[] {
  return data.map((row) => ({
    id: row.id,
    task: row.task,
    owner: row.owner,
    deadlineText: row.deadline_text,
    deadlineIso: row.deadline_iso,
    notes: row.notes,
    status: row.status ?? "open",
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    dismissedAt: row.dismissed_at,
    meetingSubject: row.insight?.subject ?? "Unknown Meeting",
    meetingDate: row.insight?.start_time ?? "",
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
export async function getTasks(): Promise<Task[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_action_items")
    .select(TASK_SELECT)
    .order("id", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch tasks", error);
    return [];
  }

  if (!data) return [];

  return mapTaskRows(data as unknown as RawTaskRow[]);
}

/**
 * Fetches action items assigned to the current user by matching stable aliases
 * derived from their account identity (email + display-name variants).
 */
export async function getTasksForOwner(
  user: Session["user"] | null | undefined
): Promise<Task[]> {
  const assignee = buildTaskAssigneeIdentity(user);

  if (assignee.aliases.length === 0) {
    return [];
  }

  try {
    const supabase = getSupabaseAdmin();
    const orCondition = assignee.aliases
      .map((alias) => `owner.ilike."${alias}"`)
      .join(",");

    const { data, error } = await supabase
      .from("meeting_action_items")
      .select(TASK_SELECT)
      .or(orCondition)
      .order("id", { ascending: false });

    if (error) {
      logErrorTrace("Failed to fetch tasks for assignee from database", error);
      return [];
    }

    if (!data) return [];

    return mapTaskRows(data as unknown as RawTaskRow[]);
  } catch (error) {
    logErrorTrace("Failed to fetch tasks for assignee", error, {
      displayName: assignee.displayName,
      email: assignee.email,
    });
    return [];
  }
}

export async function getActiveTasksForOwner(
  user: Session["user"] | null | undefined
): Promise<Task[]> {
  const tasks = await getTasksForOwner(user);
  return tasks.filter((task) => isActiveTaskStatus(task.status));
}

export async function getTaskById(taskId: number): Promise<Task | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_action_items")
    .select(TASK_SELECT)
    .eq("id", taskId)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to fetch task by id", error, { taskId });
    return null;
  }

  if (!data) {
    return null;
  }

  return mapTaskRows([data as unknown as RawTaskRow])[0] ?? null;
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
  const supabase = getSupabaseAdmin();
  const statusPatch =
    input.status === "done"
      ? { completed_at: new Date().toISOString(), dismissed_at: null }
      : input.status === "dismissed"
        ? { dismissed_at: new Date().toISOString(), completed_at: null }
        : input.status
          ? { completed_at: null, dismissed_at: null }
          : {};

  const { data, error } = await supabase
    .from("meeting_action_items")
    .update({
      ...(input.task !== undefined ? { task: input.task } : {}),
      ...(input.owner !== undefined ? { owner: input.owner } : {}),
      ...(input.deadlineText !== undefined ? { deadline_text: input.deadlineText } : {}),
      ...(input.deadlineIso !== undefined ? { deadline_iso: input.deadlineIso } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...statusPatch,
    })
    .eq("id", taskId)
    .select(TASK_SELECT)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to update task", error, { taskId });
    throw error;
  }

  return data ? mapTaskRows([data as unknown as RawTaskRow])[0] ?? null : null;
}
