import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export type SyncJobStatus = "pending" | "processing" | "completed" | "failed";

export interface ISyncJob extends Document {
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
  retry_count: number;
  timeout_count: number;
  started_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const SyncJobSchema: Schema = new Schema({
  user_email: { type: String, required: true },
  series_key: { type: String, required: true },
  section_name: { type: String, required: true },
  month_label: { type: String, required: true },
  week_number: { type: Number, required: true },
  page_title: { type: String, required: true },
  segment_start_date: { type: String, required: true },
  segment_end_date: { type: String, required: true },
  meeting_data: { type: Schema.Types.Mixed },
  access_token: { type: String, required: true, default: "" },
  status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending" },
  error_message: { type: String, default: null },
  retry_count: { type: Number, default: 0 },
  timeout_count: { type: Number, default: 0 },
  started_at: { type: Date, default: null },
  completed_at: { type: Date, default: null },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
});

// Partial unique index: only one active (pending/processing) job per user+series+page
SyncJobSchema.index(
  { user_email: 1, series_key: 1, page_title: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["pending", "processing"] } },
  }
);

// Index for fast queue drain queries
SyncJobSchema.index({ status: 1, created_at: 1 });

export default mongoose.models.SyncJob ||
  mongoose.model<ISyncJob>('SyncJob', SyncJobSchema, 'sync_jobs');
