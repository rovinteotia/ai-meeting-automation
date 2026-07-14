import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export type TranscriptStatusEntry = {
  subject: string;
  status: "found" | "no_transcript" | "no_join_url" | "cached";
  reason?: string;
};

export interface IWeeklyTranscriptSummary extends Document {
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  summary?: string;
  action_items?: Record<string, unknown>[];
  risk_items?: Record<string, unknown>[];
  decision_items?: Record<string, unknown>[];
  follow_up_activities?: Record<string, unknown>[];
  meeting_count: number;
  meetings_analyzed: number;
  meetings_with_transcript: number;
  meetings_without_transcript: number;
  transcript_status_breakdown: TranscriptStatusEntry[];
  status: "published" | "placeholder" | "no_transcripts";
  processing_attempts: number;
  created_at: Date;
  updated_at: Date;
}

const WeeklyTranscriptSummarySchema: Schema = new Schema({
  user_email: { type: String, required: true },
  series_key: { type: String, required: true },
  section_name: { type: String, required: true },
  month_label: { type: String, required: true },
  week_number: { type: Number, required: true },
  page_title: { type: String, required: true },
  segment_start_date: { type: String, required: true },
  segment_end_date: { type: String, required: true },
  summary: { type: String },
  action_items: { type: [Schema.Types.Mixed] },
  risk_items: { type: [Schema.Types.Mixed] },
  decision_items: { type: [Schema.Types.Mixed] },
  follow_up_activities: { type: [Schema.Types.Mixed] },
  meeting_count: { type: Number, required: true },
  meetings_analyzed: { type: Number, default: 0 },
  meetings_with_transcript: { type: Number, default: 0 },
  meetings_without_transcript: { type: Number, default: 0 },
  transcript_status_breakdown: { type: [Schema.Types.Mixed], default: [] },
  status: { type: String, enum: ["published", "placeholder", "no_transcripts"], required: true },
  processing_attempts: { type: Number, default: 0 },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
});

// Compound unique index for upsert behavior
WeeklyTranscriptSummarySchema.index({ user_email: 1, series_key: 1, page_title: 1 }, { unique: true });

WeeklyTranscriptSummarySchema.pre('save', function () {
  this.updated_at = getISTDate();
});

export default mongoose.models.WeeklyTranscriptSummary || mongoose.model<IWeeklyTranscriptSummary>('WeeklyTranscriptSummary', WeeklyTranscriptSummarySchema, 'weekly_transcript_summaries');
