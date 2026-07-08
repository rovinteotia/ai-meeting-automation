import type {
  TranscriptActionItem,
  TranscriptDecision,
  TranscriptSpeakerKeyPoint,
  TranscriptFollowUp,
  TranscriptRisk,
} from "@/features/meetings/lib/transcript-insight-schema";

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
