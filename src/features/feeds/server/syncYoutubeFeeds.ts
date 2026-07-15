import Parser from "rss-parser";
import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongodb/mongoose";
import TechBlogFeedModel from "@/server/models/TechBlogFeed";
import { getUniqueYoutubeChannels } from "./youtubeChannels";
import { resolveYoutubeChannelId } from "./resolveYoutubeChannelId";
import { analyzeFeedArticle } from "./analyzeFeedArticle";

interface YoutubeRssItem {
  link?: string;
  title?: string;
  pubDate?: string;
  isoDate?: string;
  contentSnippet?: string;
  "media:group"?: {
    "media:description"?: string;
    "media:thumbnail"?: { $?: { url?: string } };
  };
}

const parser = new Parser({
  customFields: {
    item: ["media:group"],
  },
});

function cleanSummary(text: string | undefined | null | unknown, maxLength = 280): string | null {
  if (!text) return null;
  let str: string;
  if (typeof text === "string") {
    str = text;
  } else if (typeof text === "object" && text !== null) {
    str = JSON.stringify(text);
  } else {
    return null;
  }
  const cleaned = str.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trim()}...` : cleaned;
}

function extractVideoId(videoUrl: string): string | null {
  const patterns = [
    /[?&]v=([^&]+)/,
    /youtu\.be\/([^?&]+)/,
    /youtube\.com\/embed\/([^?&]+)/,
    /youtube\.com\/v\/([^?&]+)/,
  ];

  for (const pattern of patterns) {
    const match = videoUrl.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function getVideoThumbnail(item: YoutubeRssItem, videoUrl: string): string | null {
  const rssThumb = item["media:group"]?.["media:thumbnail"]?.["$"]?.url;
  if (rssThumb) return rssThumb;

  const videoId = extractVideoId(videoUrl);
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }

  return null;
}

async function syncChannelVideos(
  company: string,
  channelUrl: string,
  videosPerChannel = 1
): Promise<number> {
  const channelId = await resolveYoutubeChannelId(company, channelUrl);
  if (!channelId) {
    console.warn(`Skipping ${company}: could not resolve channel ID from ${channelUrl}`);
    return 0;
  }

  let feed;
  try {
    feed = await parser.parseURL(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
    );
  } catch (error) {
    console.error(`Failed to fetch YouTube RSS for ${company} (channelId: ${channelId}):`, error);
    return 0;
  }

  if (!feed?.items?.length) {
    console.warn(`No videos found in RSS feed for ${company}`);
    return 0;
  }

  let inserted = 0;

  for (const rawItem of feed.items.slice(0, videosPerChannel)) {
    const item = rawItem as YoutubeRssItem;
    const videoUrl = item.link;
    const title = item.title;

    if (!videoUrl || !title || !videoUrl.includes("youtube.com/watch")) {
      continue;
    }

    const existing = await TechBlogFeedModel.findOne({ url: videoUrl }).lean();
    if (existing) continue;

    const rawDesc =
      item["media:group"]?.["media:description"] ||
      item.contentSnippet ||
      null;
    const description = typeof rawDesc === "string"
      ? rawDesc
      : typeof rawDesc === "object" && rawDesc !== null
        ? JSON.stringify(rawDesc)
        : null;
    const summary = cleanSummary(description) ?? `Latest video from ${company}.`;
    const publishedAt = item.pubDate || item.isoDate || new Date().toISOString();
    const imageUrl = getVideoThumbnail(item, videoUrl);

    const aiData = await analyzeFeedArticle({
      title,
      company,
      url: videoUrl,
      contentSnippet: description,
      publishedAt,
    });

    try {
      await TechBlogFeedModel.create({
        url: videoUrl,
        title,
        company,
        image_url: imageUrl,
        skills: aiData.skills,
        reviewer: aiData.reviewer,
        summary: aiData.summary ?? summary,
        ai_score: aiData.ai_score,
        is_trending: aiData.is_trending,
        source_type: "youtube",
        published_at: new Date(publishedAt),
      });
      inserted += 1;
      console.log(`Inserted YouTube video: "${title}" from ${company}`);
    } catch (error) {
      console.error(`Failed to insert YouTube video for ${company}:`, error);
    }
  }

  return inserted;
}

async function runWithConcurrency<T>(
  items: T[],
  worker: (item: T) => Promise<number>,
  concurrency: number
): Promise<number> {
  let index = 0;
  let total = 0;

  async function runWorker() {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      total += await worker(current);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker())
  );

  return total;
}

export async function syncYoutubeFeeds(options?: {
  channelBatchSize?: number;
  videosPerChannel?: number;
  concurrency?: number;
}): Promise<{ processed: number; channelsChecked: number; nextOffset: number }> {
  await connectToDatabase();

  const channels = getUniqueYoutubeChannels();
  const channelBatchSize = options?.channelBatchSize ?? 20;
  const videosPerChannel = options?.videosPerChannel ?? 1;
  const concurrency = options?.concurrency ?? 4;

  console.log(`\n=== YouTube Feed Sync ===`);
  console.log(`Total channels configured: ${channels.length}`);
  console.log(`Batch size: ${channelBatchSize}, Videos per channel: ${videosPerChannel}`);

  const counter = await mongoose.connection.collection("counters").findOneAndUpdate(
    { id: "youtube_feed_sync" },
    { $inc: { seq: channelBatchSize } },
    { returnDocument: "after", upsert: true }
  );
  const batchOffset = counter?.seq ?? 0;

  const start = batchOffset % channels.length;
  const batch: typeof channels = [];
  for (let i = 0; i < Math.min(channelBatchSize, channels.length); i += 1) {
    batch.push(channels[(start + i) % channels.length]);
  }

  console.log(`Processing batch starting at index ${start}...`);

  const processed = await runWithConcurrency(
    batch,
    (channel) =>
      syncChannelVideos(channel.company, channel.channel_id, videosPerChannel),
    concurrency
  );

  console.log(`\n=== Sync Summary ===`);
  console.log(`Channels checked: ${batch.length}`);
  console.log(`New videos inserted: ${processed}`);

  return { processed, channelsChecked: batch.length, nextOffset: batchOffset };
}
