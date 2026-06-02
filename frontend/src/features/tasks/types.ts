/**
 * Represents a task (action item) extracted from a meeting.
 */
export type TaskStatus = "open" | "in_progress" | "done" | "dismissed";

export type Task = {
  id: number;
  task: string;
  owner: string | null;
  deadlineText: string | null;
  deadlineIso: string | null;
  notes: string | null;
  status: TaskStatus;
  updatedAt: string | null;
  completedAt: string | null;
  dismissedAt: string | null;
  meetingSubject: string;
  meetingDate: string;
};

/**
 * Internal interface for the Supabase response structure.
 */
export interface RawTaskRow {
  id: number;
  task: string;
  owner: string | null;
  deadline_text: string | null;
  deadline_iso: string | null;
  notes: string | null;
  status: TaskStatus | null;
  updated_at: string | null;
  completed_at: string | null;
  dismissed_at: string | null;
  insight: {
    subject: string;
    start_time: string;
  } | null;
}
