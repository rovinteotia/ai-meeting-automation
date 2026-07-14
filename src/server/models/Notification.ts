import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export interface INotification extends Document {
  id: number;
  message: string;
  is_read: boolean;
  created_at: Date;
}

const NotificationSchema: Schema = new Schema({
  message: { type: String, required: true },
  is_read: { type: Boolean, default: false },
  created_at: { type: Date, default: getISTDate },
});

NotificationSchema.pre('save', async function () {
  if (this.isNew) {
    const counter = await mongoose.connection.collection('counters').findOneAndUpdate(
      { id: 'notifications' },
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    this.id = counter?.seq || 1;
  }
});

export default mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema, 'notifications');
