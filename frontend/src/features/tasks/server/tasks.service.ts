import "server-only";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import { logErrorTrace } from "@/shared/observability/error-trace";

/**
 * Represents a task (action item) extracted from a meeting.
 */
export type Task = {
  id: number;
  task: string;
  owner: string | null;
  deadlineText: string | null;
  deadlineIso: string | null;
  notes: string | null;
  meetingSubject: string;
  meetingDate: string;
};

/**
 * Internal interface for the Supabase response structure.
 */
interface RawTaskRow {
  id: number;
  task: string;
  owner: string | null;
  deadline_text: string | null;
  deadline_iso: string | null;
  notes: string | null;
  insight: {
    subject: string;
    start_time: string;
  } | null;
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
    .select(`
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
    `)
    .order("id", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch tasks", error);
    return [];
  }

  if (!data) return [];

  // Map the raw database rows to our clean Task type
  return (data as unknown as RawTaskRow[]).map((row) => ({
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

