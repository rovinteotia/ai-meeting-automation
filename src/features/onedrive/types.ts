export interface OneDriveDriveItem {
  id: string;
  name: string;
  lastModifiedDateTime: string;
  size: number;
  webUrl: string;
  folder?: {
    childCount?: number;
    [key: string]: unknown;
  };
  file?: Record<string, unknown>;
  "@microsoft.graph.downloadUrl"?: string;
}

export type SyncResult = {
  success: boolean;
  uploaded: number;
  skipped: number;
  deleted: number;
  failed: number;
  error?: string;
  runId?: number;
};

export type OneDriveSyncStatus = "running" | "completed" | "failed";

export type OneDriveSyncRun = {
  id: number;
  status: OneDriveSyncStatus;
  uploaded: number;
  skipped: number;
  deleted: number;
  failed: number;
  error: string | null;
  triggeredByEmail: string | null;
  triggeredByName: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export interface DbMeetingRow {
  join_url: string;
  subject: string;
  start_time: string;
  end_time: string;
  raw_summary: string | null;
  meeting_speaker_key_points?: { speaker: string; point: string }[];
  meeting_action_items?: {
    task: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
    notes: string | null;
  }[];
  meeting_key_decisions?: { decision: string }[];
  meeting_follow_up_activities?: {
    activity: string;
    owner: string | null;
    deadline_text: string | null;
    deadline_iso: string | null;
  }[];
  meeting_risk_analysis?: {
    risk: string;
    severity: string;
    owner: string | null;
    mitigation: string | null;
  }[];
}

export interface OneDriveFile {
  id: string;
  name: string;
}
