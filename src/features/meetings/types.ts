import type {
  TranscriptActionItem,
  TranscriptDecision,
  TranscriptSpeakerKeyPoint,
  TranscriptFollowUp,
  TranscriptRisk,
} from "@/features/meetings/lib/transcript-insight-schema";
import type { WeekSegment } from "@/features/meetings/lib/week-boundaries";
import type { TranscriptInsightRecord } from "@/features/meetings/server/transcript-insight-store";

export type OutlookEvent = {
  id: string;
  subject: string;
  seriesMasterId?: string | null;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isOnlineMeeting: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: { joinUrl: string };
  bodyPreview?: string;
  isAnalyzed?: boolean;
  analysisStatus?: MeetingAnalysisStatus;
  analysisError?: string | null;
};

export type MeetingAnalysisStatus = "processing" | "completed" | "failed";

// Re-exported from the canonical Zod schema — single source of truth.
export type MeetingTranscriptInsight = {
  speaker_key_points: TranscriptSpeakerKeyPoint[];
  action_items: TranscriptActionItem[];
  key_decisions: TranscriptDecision[];
  follow_up_activities: TranscriptFollowUp[];
  risk_analysis: TranscriptRisk[];
  raw_summary: string;
  raw_transcript: string;
};

export interface OnlineMeeting {
  id: string;
  joinWebUrl: string;
  subject?: string;
  creationDateTime?: string;
  startDateTime?: string;
  endDateTime?: string;
}

export interface MeetingTranscript {
  id: string;
  createdDateTime: string;
}

export type SyncJobStatus = "pending" | "processing" | "completed" | "failed";

export type SyncJobRow = {
  id: string;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  meeting_data: unknown;
  access_token: string;
  status: SyncJobStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
};

export type SyncStatusSummary = {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
};

export type SyncJobClaim = {
  id: string;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  access_token: string;
  meetings: OutlookEvent[];
};

export type WeekPipelineInput = {
  accessToken: string;
  userEmail: string;
  seriesKey: string;
  sectionName: string;
  segment: WeekSegment;
  meetings: OutlookEvent[];
  insightByKey: Map<string, TranscriptInsightRecord>;
  signal?: AbortSignal;
};

export type WeekPipelineResult = {
  pageTitle: string;
  monthLabel: string;
  sectionName: string;
  seriesKey: string;
  status: "created" | "skipped" | "empty";
  meetingCount: number;
  summaryCount: number;
};

export type WeekSegmentShape = {
  monthLabel: string;
  weekNumber: number;
  startDate: Date;
  endDate: Date;
  pageTitle: string;
};
