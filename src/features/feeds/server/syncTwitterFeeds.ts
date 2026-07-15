import Parser from "rss-parser";
import * as cheerio from "cheerio";
import connectToDatabase from "@/lib/mongodb/mongoose";
import TechBlogFeedModel from "@/server/models/TechBlogFeed";
import { analyzeFeedArticle } from "./analyzeFeedArticle";
import { logErrorTrace } from "@/shared/observability/error-trace";

const parser = new Parser({
  timeout: 15000,
  headers: {
    "User-Agent": "Mozilla/5.0 (compatible; FeedFetcher/1.0)",
  },
});

interface TwitterCompany {
  handle: string;
  name: string;
  category: string;
}

interface TwitterSyncResult {
  processed: number;
  newTweets: number;
  errors: number;
  companiesChecked: number;
}

const RSSHUB_INSTANCES = [
  "https://www.streamspigot.com/tweeter-feeder/feed",
];

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<{ success: boolean; newTweets: number }>
): Promise<{ success: boolean; newTweets: number }[]> {
  let index = 0;
  const results: { success: boolean; newTweets: number }[] = [];

  async function runWorker() {
    while (index < items.length) {
      const currentIndex = index;
      index += 1;
      const result = await fn(items[currentIndex]);
      results[currentIndex] = result;
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, items.length) },
      () => runWorker()
    )
  );

  return results;
}

async function fetchTwitterRss(
  handle: string,
  instances: string[]
): Promise<Parser.Output<Record<string, unknown>> | null> {
  for (const base of instances) {
    const url = `${base}?usernames=${handle}`;
    try {
      const feed = await parser.parseURL(url);
      if (feed && feed.items && feed.items.length > 0) {
        return feed;
      }
    } catch {
      continue;
    }
  }
  return null;
}

function extractTweetImage(
  item: Parser.Item,
  $: cheerio.CheerioAPI | null
): string | null {
  if (item.enclosure?.url) return item.enclosure.url;

  const content = item.content || item.contentSnippet || "";
  const imgMatch = content.match(
    /https?:\/\/pbs\.twimg\.com\/media\/[^\s"']+\.(?:jpg|png|gif|webp)/i
  );
  if (imgMatch) return imgMatch[0];

  if ($) {
    const firstImg = $("img").first().attr("src");
    if (firstImg && firstImg.includes("twimg.com")) return firstImg;
  }

  return null;
}

function extractTweetUrl(item: Parser.Item, handle: string): string {
  if (item.link && item.link.includes("twitter.com")) return item.link;
  if (item.link && item.link.includes("x.com")) return item.link;

  const id = item.guid || item.id;
  if (id) {
    const tweetId = id.split("/").pop();
    if (tweetId && /^\d+$/.test(tweetId)) {
      return `https://x.com/${handle}/status/${tweetId}`;
    }
  }

  return `https://x.com/${handle}`;
}

function cleanTweetContent(content: string): string {
  let cleaned = content
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > 500) {
    cleaned = cleaned.substring(0, 497) + "...";
  }

  return cleaned;
}

async function syncSingleCompany(
  company: TwitterCompany
): Promise<{ success: boolean; newTweets: number }> {
  try {
    const feed = await fetchTwitterRss(company.handle, RSSHUB_INSTANCES);
    if (!feed || !feed.items || feed.items.length === 0) {
      return { success: false, newTweets: 0 };
    }

    let newTweets = 0;
    const items = feed.items.slice(0, 5);

    for (const item of items) {
      const tweetUrl = extractTweetUrl(item, company.handle);
      const existing = await TechBlogFeedModel.findOne({ url: tweetUrl });
      if (existing) continue;

      let image = extractTweetImage(item, null);
      if (!image && item.content) {
        const $ = cheerio.load(item.content);
        image = extractTweetImage(item, $);
      }

      const title = cleanTweetContent(
        item.contentSnippet || item.title || "Tweet"
      );
      const summary = title.length > 100 ? title.substring(0, 100) + "..." : title;

      const publishDate = item.pubDate
        ? new Date(item.pubDate)
        : new Date();

      const newFeed = new TechBlogFeedModel({
        title: summary,
        url: tweetUrl,
        company: company.name,
        image_url: image || `https://ui-avatars.com/api/?name=${encodeURIComponent(company.name)}&background=1DA1F2&color=fff&size=400`,
        skills: [company.category],
        summary: title,
        source_type: "twitter",
        published_at: publishDate,
      });

      try {
        await newFeed.save();
        newTweets++;

        const aiResult = await analyzeFeedArticle({
        title: summary,
        company: company.name,
        url: tweetUrl,
        contentSnippet: title,
        publishedAt: publishDate,
      }).catch(() => null);
        if (aiResult) {
          await TechBlogFeedModel.updateOne(
            { _id: newFeed._id },
            {
              $set: {
                summary: aiResult.summary,
                skills: aiResult.skills,
                reviewer: aiResult.reviewer,
                ai_score: aiResult.ai_score,
                is_trending: aiResult.is_trending,
              },
            }
          );
        }
      } catch (saveError: unknown) {
        if (
          saveError &&
          typeof saveError === "object" &&
          "code" in saveError &&
          (saveError as { code: number }).code === 11000
        ) {
          continue;
        }
        throw saveError;
      }
    }

    return { success: true, newTweets };
  } catch (error) {
    logErrorTrace(`Twitter sync failed for @${company.handle}:`, error);
    return { success: false, newTweets: 0 };
  }
}

export async function syncTwitterFeeds(options?: {
  concurrency?: number;
  categoryFilter?: string;
  handleFilter?: string[];
}): Promise<TwitterSyncResult> {
  await connectToDatabase();
  const concurrency = options?.concurrency ?? 3;

  let companies: TwitterCompany[];
  try {
    companies = (await import("../config/twitter-companies.json"))
      .default as TwitterCompany[];
  } catch {
    console.error("Failed to load twitter-companies.json");
    return {
      processed: 0,
      newTweets: 0,
      errors: 0,
      companiesChecked: 0,
    };
  }

  if (options?.categoryFilter) {
    companies = companies.filter(
      (c) => c.category === options.categoryFilter
    );
  }

  if (options?.handleFilter && options.handleFilter.length > 0) {
    companies = companies.filter((c) =>
      options.handleFilter!.includes(c.handle)
    );
  }

  console.log(
    `[Twitter Sync] Processing ${companies.length} companies (concurrency: ${concurrency})`
  );

  let totalNew = 0;
  let totalErrors = 0;

  const results = await runWithConcurrency(
    companies,
    concurrency,
    async (company) => {
      const result = await syncSingleCompany(company);
      if (result.success) {
        totalNew += result.newTweets;
      } else {
        totalErrors++;
      }
      return result;
    }
  );

  const companiesChecked = results.filter(
    (r) => r.newTweets > 0 || r.success
  ).length;

  console.log(
    `[Twitter Sync] Done: ${totalNew} new tweets from ${companiesChecked} companies, ${totalErrors} errors`
  );

  return {
    processed: companies.length,
    newTweets: totalNew,
    errors: totalErrors,
    companiesChecked,
  };
}
