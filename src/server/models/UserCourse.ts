import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';
import { CourseSuggestion } from '@/types/development-plan';

export interface IUserCourse extends Document, CourseSuggestion {
  user_email: string;
  status: "suggested" | "in_progress" | "completed";
  created_at: Date;
  updated_at: Date;
}

const UserCourseSchema: Schema = new Schema({
  user_email: { type: String, required: true },
  title: { type: String, required: true },
  platform: { type: String, required: true },
  description: { type: String, required: true },
  link: { type: String, required: true },
  status: { type: String, enum: ["suggested", "in_progress", "completed"], default: "suggested" },
  created_at: { type: Date, default: getISTDate },
  updated_at: { type: Date, default: getISTDate },
});

UserCourseSchema.pre('save', async function () {
  this.updated_at = getISTDate();
});

export default mongoose.models.UserCourse || mongoose.model<IUserCourse>('UserCourse', UserCourseSchema, 'user_courses');
