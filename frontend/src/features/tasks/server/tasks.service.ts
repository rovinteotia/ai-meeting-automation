import "server-only";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

import type { Task, RawTaskRow } from "@/features/tasks/types/tasks.types";

const TASK_SELECT = `
  id,
  task,
  owner,
  deadline_text,
  deadline_iso,
  notes,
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
    meetingSubject: row.insight?.subject ?? "Unknown Meeting",
    meetingDate: row.insight?.start_time ?? "",
  }));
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
 * Fetches action items assigned to one user directly from Supabase.
 */
export async function getTasksForOwner(ownerName: string): Promise<Task[]> {
  const normalizedOwnerName = ownerName.trim();

  if (!normalizedOwnerName) {
    return [];
  }

  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_action_items")
    .select(TASK_SELECT)
    .ilike("owner", normalizedOwnerName)
    .order("id", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch tasks for owner", error, {
      owner: normalizedOwnerName,
    });
    return [];
  }

  if (!data) return [];

  return mapTaskRows(data as unknown as RawTaskRow[]);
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

