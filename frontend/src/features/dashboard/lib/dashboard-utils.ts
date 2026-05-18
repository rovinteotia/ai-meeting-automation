import type {
  PendingActionItem,
  RiskCounts,
  RiskSeverity,
  DetailedRisk,
  UpcomingMeeting,
} from "@/features/dashboard/types/dashboard.types";
import type { OutlookEvent } from "@/features/meetings/types/meeting.types";

export interface DeltaResult {
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
}

export interface RawDetailedRiskRow {
  id: number;
  risk: string;
  severity: string;
  mitigation: string;
  owner: string;
  created_at: string;
  insight: {
    subject: string;
  } | null;
}

export type GraphCalendarEvent = OutlookEvent & {
  attendees?: unknown[];
};

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function endOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

export function formatDelta(current: number, previous: number, noun = "from last week"): DeltaResult {
  const diff = current - previous;

  if (diff > 0) {
    return {
      delta: `\u2191 ${diff} ${noun}`,
      deltaType: "positive",
    };
  }

  if (diff < 0) {
    return {
      delta: `\u2193 ${Math.abs(diff)} ${noun}`,
      deltaType: "negative",
    };
  }

  return {
    delta: "",
    deltaType: "neutral",
  };
}

export function getActionItemStatus(dueDate: string | null): PendingActionItem["status"] {
  if (!dueDate) {
    return "upcoming";
  }

  const today = startOfLocalDay(new Date());
  const tomorrow = endOfLocalDay(new Date());
  const due = new Date(dueDate);

  if (Number.isNaN(due.getTime())) {
    return "upcoming";
  }

  if (due < today) {
    return "overdue";
  }

  if (due < tomorrow) {
    return "today";
  }

  return "upcoming";
}

export function mapGraphMeeting(meeting: GraphCalendarEvent): UpcomingMeeting {
  return {
    id: meeting.id,
    subject: meeting.subject || "No subject",
    startDateTime: meeting.start.dateTime,
    endDateTime: meeting.end.dateTime,
    startTimeZone: meeting.start.timeZone,
    endTimeZone: meeting.end.timeZone,
    attendeeCount: meeting.attendees?.length ?? 0,
    teamsJoinUrl: meeting.onlineMeeting?.joinUrl ?? null,
  };
}

export function getEmptyRiskCounts(): RiskCounts {
  return { high: 0, medium: 0, low: 0 };
}

export function normalizeRiskSeverity(severity: string): RiskSeverity {
  const normalized = severity.trim().toLowerCase();

  if (normalized === "high" || normalized === "low" || normalized === "medium") {
    return (normalized.charAt(0).toUpperCase() + normalized.slice(1)) as RiskSeverity;
  }

  return "Medium";
}

export function mapDetailedRiskRow(row: RawDetailedRiskRow): DetailedRisk {
  return {
    id: String(row.id),
    risk: row.risk,
    severity: normalizeRiskSeverity(row.severity),
    mitigation: row.mitigation,
    meetingSubject: row.insight?.subject ?? "Unknown meeting",
    owner: row.owner,
    fetchedAt: row.created_at,
  };
}

export function buildKpiDelta(current: number, previous: number, noun?: string) {
  return formatDelta(current, previous, noun);
}
