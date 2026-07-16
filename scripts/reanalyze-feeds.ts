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
  console.log(`Re-analyzing up to ${limit} feeds with updated AI prompt...\n`);

  const feeds = await TechBlogFeedModel.find({})
    .sort({ published_at: -1 })
    .limit(limit)
    .lean();

  let done = 0;
  let failed = 0;

  for (const feed of feeds) {
    try {
      const aiData = await analyzeFeedArticle({
        title: feed.title,
        company: feed.company,
        url: feed.url,
        contentSnippet: feed.summary,
        publishedAt: feed.published_at,
      });

      await TechBlogFeedModel.updateOne(
        { _id: feed._id },
        {
          $set: {
            summary: aiData.summary ?? feed.summary,
            skills: aiData.skills,
            reviewer: aiData.reviewer,
            ai_score: aiData.ai_score,
            is_trending: aiData.is_trending,
          },
        }
      );

      done++;
      console.log(`[${done}/${feeds.length}] ${feed.company} — updated`);
    } catch (err) {
      failed++;
      console.error(`Failed: ${feed.title} — ${err}`);
    }

    await sleep(5000);
  }

  console.log(`\nDone: ${done} updated, ${failed} failed`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Re-analysis failed:", error);
  process.exit(1);
});
