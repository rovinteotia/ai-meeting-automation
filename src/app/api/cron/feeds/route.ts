import { NextResponse } from 'next/server';
import Parser from 'rss-parser';
import * as cheerio from 'cheerio';
import connectToDatabase from '@/lib/mongodb/mongoose';
import TechBlogFeedModel from '@/server/models/TechBlogFeed';
import NotificationModel from '@/server/models/Notification';



const RSS_FEEDS = [
  { url: 'https://blog.cloudflare.com/rss/', company: 'Cloudflare' },
  { url: 'https://engineering.atspotify.com/feed/', company: 'Spotify Engineering' },
  { url: 'https://netflixtechblog.com/feed', company: 'Netflix' },
  { url: 'https://jfrog.com/blog/feed/', company: 'JFrog' },
  { url: 'https://redis.io/blog/feed/', company: 'Redis' },
];

export async function GET(request: Request) {
  // ── Auth check: Only allow Vercel cron or local dev ─────────────────────
  const authHeader = request.headers.get('Authorization');
  const vercelCronHeader = request.headers.get('x-vercel-cron');

  const isCronAuthed =
    process.env.NODE_ENV !== 'production' ||
    authHeader === `Bearer ${process.env.CRON_SECRET}` ||
    vercelCronHeader === '1';

  if (!isCronAuthed) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parser = new Parser({
      customFields: {
        item: ['media:content', 'media:thumbnail'],
      },
    });
    const results = [];

    for (const feed of RSS_FEEDS) {
      try {
        const parsedFeed = await parser.parseURL(feed.url);
        
        // Take top 3 recent items per feed
        const recentItems = parsedFeed.items.slice(0, 3);
        
        for (const item of recentItems) {
          if (!item.link || !item.title) continue;

          await connectToDatabase();
          // Check if already exists in DB
          const existing = await TechBlogFeedModel.findOne({ url: item.link }).lean();

          if (existing) continue; // Skip if already processed

          // Extract image from standard rss fields or content
          let imageUrl = null;
          const itemData = item as {
            'media:content'?: { $: { url?: string } };
            'content:encoded'?: string;
          };
          if (itemData['media:content']?.['$']?.url) {
            imageUrl = itemData['media:content']['$'].url;
          } else if (item.content || itemData['content:encoded']) {
            const $ = cheerio.load(itemData['content:encoded'] || item.content || '');
            const img = $('img').first().attr('src');
            if (img) imageUrl = img;
          }

          const aiData = {
            summary: null,
            skills: ['Engineering'],
            reviewer: 'Engineers',
            ai_score: 75
          };

          // Insert into MongoDB
          try {
            const feedItem = new TechBlogFeedModel({
              url: item.link,
              title: item.title,
              company: feed.company,
              image_url: imageUrl,
              skills: aiData.skills,
              reviewer: aiData.reviewer,
              summary: aiData.summary,
              ai_score: aiData.ai_score,
              published_at: item.pubDate ? new Date(item.pubDate) : new Date(),
            });
            const data = await feedItem.save();
            results.push(data);
          } catch (error) {
            console.error('Failed to insert blog:', error);
          }
        }
      } catch (feedError) {
        console.error(`Failed to parse feed ${feed.url}:`, feedError);
      }
    }

    if (results.length > 0) {
      const notification = new NotificationModel({
        message: 'Feeds updated successfully'
      });
      await notification.save();
    }

    return NextResponse.json({ success: true, processed: results.length, results });
  } catch (error) {
    console.error('RSS Cron Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
