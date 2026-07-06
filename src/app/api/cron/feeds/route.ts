import { NextResponse } from 'next/server';
import Parser from 'rss-parser';
import * as cheerio from 'cheerio';
import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';
import { getFeedAnalysisPrompt } from '@/lib/prompts/feedsPrompt';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
});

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

          // Check if already exists in DB
          const { data: existing } = await supabase
            .from('tech_blogs_feed')
            .select('id')
            .eq('url', item.link)
            .single();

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

          // Use AI to generate summary, skills, and reviewer
          const prompt = getFeedAnalysisPrompt(item.title, item.contentSnippet || item.content || '');

          const aiData = {
            summary: item.contentSnippet?.substring(0, 200) + '...',
            skills: ['Engineering'],
            reviewer: 'Engineers',
            ai_score: 75
          };

          try {
            const completion = await openai.chat.completions.create({
              model: process.env.LLM_MODEL_NAME || 'gpt-oss-120b',
              messages: [{ role: 'user', content: prompt }],
              temperature: 0.3,
            });

            const content = completion.choices[0]?.message?.content?.trim() || '';
            // Clean up possible markdown fences
            const jsonStr = content.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
            const parsed = JSON.parse(jsonStr);
            if (parsed.summary) aiData.summary = parsed.summary;
            if (parsed.skills && Array.isArray(parsed.skills)) aiData.skills = parsed.skills.slice(0, 3);
            if (parsed.reviewer) aiData.reviewer = parsed.reviewer;
            if (parsed.ai_score) aiData.ai_score = parsed.ai_score;
          } catch (aiError) {
            console.error(`AI extraction failed for ${item.title}:`, aiError);
          }

          // Insert into Supabase
          const { data, error } = await supabase.from('tech_blogs_feed').insert({
            url: item.link,
            title: item.title,
            company: feed.company,
            image_url: imageUrl,
            skills: aiData.skills,
            reviewer: aiData.reviewer,
            summary: aiData.summary,
            ai_score: aiData.ai_score,
            published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
          }).select();

          if (error) {
            console.error('Failed to insert blog:', error);
          } else if (data) {
            results.push(data[0]);
          }
        }
      } catch (feedError) {
        console.error(`Failed to parse feed ${feed.url}:`, feedError);
      }
    }

    if (results.length > 0) {
      await supabase.from('notifications').insert({
        title: 'Feeds Updated',
        message: 'Feeds updated successfully'
      });
    }

    return NextResponse.json({ success: true, processed: results.length, results });
  } catch (error) {
    console.error('RSS Cron Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
