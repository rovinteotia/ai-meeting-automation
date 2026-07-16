import TechBlogFeedModel from "@/server/models/TechBlogFeed";
import { analyzeFeedArticle } from "@/features/feeds/server/analyzeFeedArticle";

export async function backfillUnanalyzedFeeds(limit = 5) {
  const staleFeeds = await TechBlogFeedModel.find({
    $or: [
      { is_trending: { $exists: false } },
      { ai_score: { $lte: 50 } },
    ],
  })
    .sort({ published_at: -1 })
    .limit(limit)
    .lean();

  for (const feed of staleFeeds) {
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
  }

  return staleFeeds.length;
}
