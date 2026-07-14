import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export interface IRiskItem extends Document {
  id: number;
  risk: string;
  severity: string;
  owner?: string;
  mitigation?: string;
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

const RiskItemSchema: Schema = new Schema({
  risk: { type: String, required: true },
  severity: { type: String, required: true },
  owner: { type: String },
  mitigation: { type: String },
  deadline_text: { type: String },
  deadline_iso: { type: String },
  notes: { type: String },
  status: { type: String, default: 'open' },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
  completed_at: { type: Date },
  dismissed_at: { type: Date },
  insight: { type: Number, ref: 'MeetingTranscriptInsight' }, // Reference by integer ID
});

RiskItemSchema.pre('save', function () {
  this.updated_at = getISTDate();
});

RiskItemSchema.pre('save', async function () {
  if (this.isNew) {
    const counter = await mongoose.connection.collection('counters').findOneAndUpdate(
      { id: 'meeting_risk_analysis' },
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    this.id = counter?.seq || 1;
  }
});

export default mongoose.models.RiskItem || mongoose.model<IRiskItem>('RiskItem', RiskItemSchema, 'meeting_risk_analysis');
