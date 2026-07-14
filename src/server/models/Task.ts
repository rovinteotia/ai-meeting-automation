import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export interface ITask extends Document {
  id: number;
  task: string;
  owner?: string;
  deadline_text?: string;
  deadline_iso?: string;
  notes?: string;
  status: string;
  created_at: Date;
  updated_at: Date;
  completed_at?: Date;
  dismissed_at?: Date;
  insight: number; // reference to the integer ID
}

const TaskSchema: Schema = new Schema({
  task: { type: String, required: true },
  owner: { type: String },
  deadline_text: { type: String },
  deadline_iso: { type: String },
  notes: { type: String },
  status: { type: String, default: 'open' },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
  completed_at: { type: Date },
  dismissed_at: { type: Date },
  insight: { type: Number, ref: 'MeetingTranscriptInsight' }, // Reference by integer ID!
});

TaskSchema.pre('save', function () {
  this.updated_at = getISTDate();
});

TaskSchema.pre('save', async function () {
  if (this.isNew) {
    const counter = await mongoose.connection.collection('counters').findOneAndUpdate(
      { id: 'meeting_action_items' },
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    this.id = counter?.seq || 1;
  }
});

export default mongoose.models.Task || mongoose.model<ITask>('Task', TaskSchema, 'meeting_action_items');
