export interface KpiData {
  value: number;
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
  barPercent: number;
}

export interface RiskCounts {
  high: number;
  medium: number;
  low: number;
}

export interface PendingActionItem {
  id: string;
  title: string;
  dueDate: string | null;
  status: "overdue" | "today" | "upcoming";
  meetingSubject: string;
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
  analyzedAt: string;
  keyTopics: string[];
}

export interface DetailedRisk {
  id: string;
  risk: string;
  severity: "High" | "Medium" | "Low";
  mitigation: string;
  meetingSubject: string;
  owner: string | null;
}

export type DashboardTab = "upcoming" | "analysed" | "risks" | "actions";
