import mongoose, { Schema, Document } from 'mongoose';
import { getISTDate } from '@/lib/timezone';

export interface ITechBlogFeed extends Document {
  id: number;
  title: string;
  url: string;
  company: string;
  image_url?: string;
  skills?: string[];
  reviewer?: string;
  summary?: string;
  ai_score?: number;
  is_trending?: boolean;
  source_type?: "blog" | "youtube" | "twitter";
  published_at: Date;
  created_at: Date;
}

const TechBlogFeedSchema: Schema = new Schema({
  title: { type: String, required: true },
  url: { type: String, required: true },
  company: { type: String, required: true },
  image_url: { type: String },
  skills: { type: [String] },
  reviewer: { type: String },
  summary: { type: String },
  ai_score: { type: Number },
  is_trending: { type: Boolean, default: false },
  source_type: { type: String, enum: ["blog", "youtube", "twitter"], default: "blog" },
  published_at: { type: Date, required: true },
  created_at: { type: Date, default: getISTDate },
});

TechBlogFeedSchema.pre('save', async function () {
  if (this.isNew) {
    const counter = await mongoose.connection.collection('counters').findOneAndUpdate(
      { id: 'tech_blogs_feed' },
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    this.id = counter?.seq || 1;
  }
});

export default mongoose.models.TechBlogFeed || mongoose.model<ITechBlogFeed>('TechBlogFeed', TechBlogFeedSchema, 'tech_blogs_feed');
