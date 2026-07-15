import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';
import { ChatMessage } from '@/types/chat';

export interface IChatSession extends Document {
  session_id: string;
  user_email: string;
  messages: ChatMessage[];
  strengths: string[];
  weaknesses: string[];
  skills: string[];
  created_at: Date;
  updated_at: Date;
}

const ChatSessionSchema: Schema = new Schema({
  session_id: { type: String, required: true },
  user_email: { type: String, required: true },
  messages: { type: Array, default: [] },
  strengths: { type: [String], default: [] },
  weaknesses: { type: [String], default: [] },
  skills: { type: [String], default: [] },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
});

ChatSessionSchema.pre('save', async function () {
  this.updated_at = getISTDate();
});

export default mongoose.models.ChatSession || mongoose.model<IChatSession>('ChatSession', ChatSessionSchema, 'chat_sessions');
