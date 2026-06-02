export type RiskItemStatus = "open" | "in_progress" | "done" | "dismissed";

export type RiskItem = {
  id: number;
  risk: string;
  severity: string;
  owner: string | null;
  mitigation: string;
  deadlineText: string | null;
  deadlineIso: string | null;
  notes: string | null;
  status: RiskItemStatus;
  updatedAt: string | null;
  completedAt: string | null;
  dismissedAt: string | null;
  meetingSubject: string;
  meetingDate: string;
};

export interface RawRiskItemRow {
  id: number;
  risk: string;
  severity: string;
  owner: string | null;
  mitigation: string;
  deadline_text: string | null;
  deadline_iso: string | null;
  notes: string | null;
  status: RiskItemStatus | null;
  updated_at: string | null;
  completed_at: string | null;
  dismissed_at: string | null;
  insight: {
    subject: string;
    start_time: string;
  } | null;
}
