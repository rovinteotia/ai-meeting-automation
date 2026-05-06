export type OutlookEvent = {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isOnlineMeeting: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: { joinUrl: string };
  bodyPreview?: string;
};

export type TranscriptActionItem = {
  task: string;
  owner: string | null;
  deadline_text: string | null;
  deadline_iso: string | null;
  notes: string | null;
};

export type TranscriptDecision = {
  decision: string;
};

export type TranscriptSpeakerKeyPoint = {
  speaker: string;
  point: string;
};

export type TranscriptFollowUp = {
  activity: string;
  owner: string | null;
  deadline_text: string | null;
  deadline_iso: string | null;
};

export type TranscriptRisk = {
  risk: string;
  severity: "High" | "Medium" | "Low";
  owner: string | null;
  mitigation: string;
};

export type MeetingTranscriptInsight = {
  speaker_key_points: TranscriptSpeakerKeyPoint[];
  action_items: TranscriptActionItem[];
  key_decisions: TranscriptDecision[];
  follow_up_activities: TranscriptFollowUp[];
  risk_analysis: TranscriptRisk[];
  raw_summary: string;
  raw_transcript: string;
};
