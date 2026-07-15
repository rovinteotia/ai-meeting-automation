import mongoose, { Schema, Document } from "mongoose";
import { getISTDate } from "@/lib/timezone";

export interface IYoutubeChannelCache extends Document {
  company: string;
  channel_url: string;
  channel_id: string;
  updated_at: Date;
}

const YoutubeChannelCacheSchema = new Schema({
  company: { type: String, required: true, unique: true },
  channel_url: { type: String, required: true },
  channel_id: { type: String, required: true },
  updated_at: { type: Date, default: getISTDate },
});

export default mongoose.models.YoutubeChannelCache ||
  mongoose.model<IYoutubeChannelCache>(
    "YoutubeChannelCache",
    YoutubeChannelCacheSchema,
    "youtube_channel_cache"
  );
