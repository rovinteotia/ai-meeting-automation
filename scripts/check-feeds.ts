import "dotenv/config";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import TechBlogFeedModel from "../src/server/models/TechBlogFeed";

async function main() {
  console.log("Checking feeds in database...\n");

  try {
    await connectToDatabase();

    const totalFeeds = await TechBlogFeedModel.countDocuments();
    console.log(`Total feeds in database: ${totalFeeds}`);

    const youtubeFeeds = await TechBlogFeedModel.countDocuments({ source_type: "youtube" });
    console.log(`YouTube feeds: ${youtubeFeeds}`);

    const blogFeeds = await TechBlogFeedModel.countDocuments({ source_type: "blog" });
    console.log(`Blog feeds: ${blogFeeds}`);

    const recentFeeds = await TechBlogFeedModel.find()
      .sort({ created_at: -1 })
      .limit(10)
      .select("title company source_type image_url published_at")
      .lean();

    console.log("\n--- Recent Feeds ---");
    recentFeeds.forEach((feed, i) => {
      console.log(`${i + 1}. [${feed.source_type || "blog"}] ${feed.company}: ${feed.title}`);
      if (feed.image_url) {
        console.log(`   Thumbnail: ${feed.image_url.substring(0, 80)}...`);
      }
    });

    const feedsWithImages = await TechBlogFeedModel.countDocuments({
      image_url: { $exists: true, $ne: null },
    });
    console.log(`\nFeeds with images: ${feedsWithImages}`);

    const feedsWithoutImages = await TechBlogFeedModel.countDocuments({
      $or: [
        { image_url: { $exists: false } },
        { image_url: null },
        { image_url: "" },
      ],
    });
    console.log(`Feeds without images: ${feedsWithoutImages}`);

  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }

  process.exit(0);
}

main();
