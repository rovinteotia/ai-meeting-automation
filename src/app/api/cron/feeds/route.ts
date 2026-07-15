import { NextResponse } from 'next/server';
import Parser from 'rss-parser';
import * as cheerio from 'cheerio';
import connectToDatabase from '@/lib/mongodb/mongoose';
import TechBlogFeedModel from '@/server/models/TechBlogFeed';
import NotificationModel from '@/server/models/Notification';
import { backfillUnanalyzedFeeds } from '@/features/feeds/server/backfillUnanalyzedFeeds';
import { analyzeFeedArticle } from '@/features/feeds/server/analyzeFeedArticle';
import { syncYoutubeFeeds } from '@/features/feeds/server/syncYoutubeFeeds';
import { syncTwitterFeeds } from '@/features/feeds/server/syncTwitterFeeds';

const RSS_FEEDS = [
  { url: 'https://blog.cloudflare.com/rss/', company: 'Cloudflare' },
  { url: 'https://engineering.atspotify.com/feed/', company: 'Spotify Engineering' },
  { url: 'https://netflixtechblog.com/feed', company: 'Netflix' },
  { url: 'https://jfrog.com/blog/feed/', company: 'JFrog' },
  { url: 'https://redis.io/blog/feed/', company: 'Redis' },
];

export const maxDuration = 60;

function extractContentSnippet(item: Record<string, unknown>): string | null {
  const encoded = item['content:encoded'];
  const content = item.content;
  const raw = (typeof encoded === 'string' ? encoded : null)
    ?? (typeof content === 'string' ? content : null);

  if (!raw) return null;

  const $ = cheerio.load(raw);
  return $.text().replace(/\s+/g, ' ').trim().slice(0, 1200) || null;
}

export async function GET(request: Request) {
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
    await connectToDatabase();

    const parser = new Parser({
      customFields: {
        item: ['media:content', 'media:thumbnail', 'content:encoded'],
      },
    });
    const results: unknown[] = [];

    const fetchFeed = async (feed: typeof RSS_FEEDS[0]) => {
      try {
        const parsedFeed = await parser.parseURL(feed.url);
        const recentItems = parsedFeed.items.slice(0, 3);

        for (const item of recentItems) {
          if (!item.link || !item.title) continue;

          const existing = await TechBlogFeedModel.findOne({ url: item.link }).lean();
          if (existing) continue;

          const itemData = item as unknown as Record<string, unknown>;
          let imageUrl = null;
          if ((itemData['media:content'] as { $?: { url?: string } })?.['$']?.url) {
            imageUrl = (itemData['media:content'] as { $: { url: string } })['$'].url;
          } else if (item.content || itemData['content:encoded']) {
            const $ = cheerio.load(String(itemData['content:encoded'] || item.content || ''));
            const img = $('img').first().attr('src');
            if (img) imageUrl = img;
          }

          const contentSnippet = extractContentSnippet(itemData);
          const aiData = await analyzeFeedArticle({
            title: item.title,
            company: feed.company,
            url: item.link,
            contentSnippet,
            publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
          });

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
              is_trending: aiData.is_trending,
              source_type: 'blog',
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
    };

    await Promise.all(RSS_FEEDS.map(fetchFeed));

    const youtubeSync = await syncYoutubeFeeds({
      channelBatchSize: 25,
      videosPerChannel: 1,
      concurrency: 4,
    });

    const twitterSync = await syncTwitterFeeds({
      concurrency: 3,
    });

    const reanalyzed = await backfillUnanalyzedFeeds(3);

    if (results.length > 0) {
      const notification = new NotificationModel({
        message: 'Feeds updated successfully'
      });
      await notification.save();
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      youtubeProcessed: youtubeSync.processed,
      youtubeChannelsChecked: youtubeSync.channelsChecked,
      twitterProcessed: twitterSync.newTweets,
      twitterCompaniesChecked: twitterSync.companiesChecked,
      reanalyzed,
      results,
    });
  } catch (error) {
    console.error('RSS Cron Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
