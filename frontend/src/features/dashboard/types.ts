export type RiskSeverity = "High" | "Medium" | "Low";
export type RiskSeverityKey = Lowercase<RiskSeverity>;

export interface KpiData {
  value: number;
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
}

export type RiskCounts = Record<RiskSeverityKey, number>;

import type { TaskStatus } from "@/features/tasks/types";
import type { RiskItemStatus } from "@/features/risk-items/types";

export interface PendingActionItem {
  id: string;
  title: string;
  dueDate: string | null;
  deadlineStatus: "overdue" | "today" | "upcoming";
  status: TaskStatus;
  meetingSubject: string;
  owner: string | null;
}

export interface UpcomingMeeting {
  id: string;
  subject: string;
  startDateTime: string;
  endDateTime: string;
  startTimeZone: string;
  endTimeZone: string;
  attendeeCount: number;
  teamsJoinUrl: string | null;
}

export interface AnalysedMeeting {
  id: string;
  subject: string;
  meetingStartTime: string;
  summarizedAt: string;
}

export interface FailedAnalysis {
  id: string;
  subject: string;
  joinUrl: string;
  meetingStartTime: string;
  meetingEndTime: string;
  error: string;
  failedAt: string;
}

export interface DetailedRisk {
  id: string;
  risk: string;
  severity: RiskSeverity;
  mitigation: string;
  meetingSubject: string;
  owner: string | null;
  status: RiskItemStatus;
  /** ISO-8601 timestamp when this risk was identified (DB created_at). */
  fetchedAt: string;
}

export type DashboardTab = "upcoming" | "analysed" | "risks" | "actions" | "unprocessed";

export interface RiskSummary {
  counts: RiskCounts;
  total: number;
  previousWeekTotal: number;
}

export interface ActionItemsSummary {
  items: PendingActionItem[];
  totalCount: number;
  overdueCount: number;
}

export interface AnalysedMeetingsSummary {
  meetings: AnalysedMeeting[];
  totalCount: number;
  previousWeekCount: number;
}
