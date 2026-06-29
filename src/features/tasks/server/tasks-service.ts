import "server-only";

import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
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
  insight:meeting_transcript_insights!inner (
    subject,
    start_time,
    user_email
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
export async function getTasks(userEmail: string): Promise<Task[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_action_items")
    .select(TASK_SELECT)
    .eq("insight.user_email", userEmail)
    .order("id", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch tasks", error);
    return [];
  }

  if (!data) return [];

  return mapTaskRows(data as unknown as RawTaskRow[]);
}

export async function getActiveTasks(userEmail: string): Promise<Task[]> {
  const tasks = await getTasks(userEmail);
  return tasks.filter((task) => isActiveTaskStatus(task.status));
}

export async function getTaskById(taskId: number, userEmail?: string): Promise<Task | null> {
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from("meeting_action_items")
    .select(TASK_SELECT)
    .eq("id", taskId);

  if (userEmail) {
    query = query.eq("insight.user_email", userEmail);
  }

  const { data, error } = await query.maybeSingle();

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
