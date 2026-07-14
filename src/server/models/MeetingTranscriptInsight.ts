import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';
import type { TranscriptInsight } from "@/features/meetings/lib/transcript-insight-schema";

export interface IMeetingTranscriptInsight extends Document {
  user_email: string;
  meeting_id: string | null;
  transcript_id: string | null;
  join_url: string;
  subject: string;
  start_time: Date;
  end_time: Date;
  transcript_created_at: Date | null;
  
  // Metadata
  summary_version: number;
  analysis_status: 'processing' | 'completed' | 'failed';
  analysis_error: string | null;
  model_name: string | null;
  prompt_version: number | null;
  processing_started_at: Date | null;
  processed_at: Date | null;

  // Insights
  raw_summary: string | null;
  meeting_speaker_key_points: TranscriptInsight["speaker_key_points"];
  meeting_action_items: TranscriptInsight["action_items"];
  meeting_key_decisions: TranscriptInsight["key_decisions"];
  meeting_follow_up_activities: TranscriptInsight["follow_up_activities"];
  meeting_risk_analysis: TranscriptInsight["risk_analysis"];

  created_at: Date;
  updated_at: Date;
}

const SpeakerKeyPointSchema = new Schema({
  speaker: { type: String, required: true },
  point: { type: String, required: true },
}, { _id: false });

const ActionItemSchema = new Schema({
  task: { type: String, required: true },
  owner: { type: String, default: null },
  deadline_text: { type: String, default: null },
  deadline_iso: { type: String, default: null },
  notes: { type: String, default: null },
}, { _id: false });

const KeyDecisionSchema = new Schema({
  decision: { type: String, required: true },
}, { _id: false });

const FollowUpSchema = new Schema({
  activity: { type: String, required: true },
  owner: { type: String, default: null },
  deadline_text: { type: String, default: null },
  deadline_iso: { type: String, default: null },
}, { _id: false });

const RiskAnalysisSchema = new Schema({
  risk: { type: String, required: true },
  severity: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
  owner: { type: String, default: null },
  mitigation: { type: String, required: true },
}, { _id: false });

const MeetingTranscriptInsightSchema: Schema = new Schema({
  user_email: { type: String, required: true },
  meeting_id: { type: String, default: null },
  transcript_id: { type: String, default: null },
  join_url: { type: String, required: true },
  subject: { type: String, required: true },
  start_time: { type: Date, required: true },
  end_time: { type: Date, required: true },
  transcript_created_at: { type: Date, default: null },
  
  summary_version: { type: Number, required: true },
  analysis_status: { type: String, enum: ['processing', 'completed', 'failed'], default: 'processing' },
  analysis_error: { type: String, default: null },
  model_name: { type: String, default: null },
  prompt_version: { type: Number, default: null },
  processing_started_at: { type: Date, default: null },
  processed_at: { type: Date, default: null },

  raw_summary: { type: String, default: null },
  meeting_speaker_key_points: { type: [SpeakerKeyPointSchema], default: [] },
  meeting_action_items: { type: [ActionItemSchema], default: [] },
  meeting_key_decisions: { type: [KeyDecisionSchema], default: [] },
  meeting_follow_up_activities: { type: [FollowUpSchema], default: [] },
  meeting_risk_analysis: { type: [RiskAnalysisSchema], default: [] },

  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
});

// Enforce unique constraints corresponding to the Supabase primary key setup
MeetingTranscriptInsightSchema.index(
  { user_email: 1, join_url: 1, start_time: 1, end_time: 1 }, 
  { unique: true }
);

// Index for getting recent insights
MeetingTranscriptInsightSchema.index({ user_email: 1, start_time: -1 });

MeetingTranscriptInsightSchema.pre('save', async function () {
  this.updated_at = getISTDate();
});

export default mongoose.models.MeetingTranscriptInsight || mongoose.model<IMeetingTranscriptInsight>('MeetingTranscriptInsight', MeetingTranscriptInsightSchema, 'meeting_transcript_insights');
