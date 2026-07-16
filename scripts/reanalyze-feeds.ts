import "dotenv/config";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import TechBlogFeedModel from "../src/server/models/TechBlogFeed";
import { analyzeFeedArticle } from "../src/features/feeds/server/analyzeFeedArticle";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  await connectToDatabase();

  const limit = parseInt(process.argv[2] || "50", 10);
  console.log(`Re-analyzing up to ${limit} feeds with short/empty summaries...\n`);

  const feeds = await TechBlogFeedModel.find({
    $or: [
      { summary: { $exists: false } },
      { summary: null },
      { summary: "" },
      { $expr: { $lt: [{ $strLenCP: { $ifNull: ["$summary", ""] } }, 40] } },
    ],
  })
    .sort({ published_at: -1 })
    .limit(limit)
    .lean();

  console.log(`Found ${feeds.length} feeds to re-analyze\n`);

  let done = 0;
  let failed = 0;

  for (const feed of feeds) {
    try {
      const contentSnippet = feed.summary || feed.title || "";

      const aiData = await analyzeFeedArticle({
        title: feed.title,
        company: feed.company,
        url: feed.url,
        contentSnippet,
        publishedAt: feed.published_at,
      });

      if (aiData.summary && aiData.summary.length > 20) {
        await TechBlogFeedModel.updateOne(
          { _id: feed._id },
          {
            $set: {
              summary: aiData.summary,
              skills: aiData.skills,
              reviewer: aiData.reviewer,
              ai_score: aiData.ai_score,
              is_trending: aiData.is_trending,
            },
          }
        );
        console.log(`[${done + 1}/${feeds.length}] ${feed.company} — updated (${aiData.summary.length} chars)`);
      } else {
        console.log(`[${done + 1}/${feeds.length}] ${feed.company} — skipped (summary too short: ${aiData.summary?.length || 0})`);
      }

      done++;
    } catch (err) {
      failed++;
      console.error(`Failed: ${feed.title?.substring(0, 50)} — ${err}`);
    }

    await sleep(5000);
  }

  console.log(`\nDone: ${done} processed, ${failed} failed`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Re-analysis failed:", error);
  process.exit(1);
});
