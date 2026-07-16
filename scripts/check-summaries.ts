import "dotenv/config";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import TechBlogFeedModel from "../src/server/models/TechBlogFeed";

async function main() {
  await connectToDatabase();

  const feeds = await TechBlogFeedModel.find({})
    .sort({ published_at: -1 })
    .lean();

  let short = 0;
  for (const f of feeds) {
    const s = (f.summary || "").length;
    const t = (f.title || "").length;
    if (s < 40) {
      short++;
      console.log("SHORT", (f.company || "").padEnd(18), "t:" + t, "s:" + s, "|", (f.summary || f.title || "").substring(0, 120));
    }
  }
  console.log(`\nTotal: ${feeds.length}, Short summaries (< 40 chars): ${short}`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Failed:", error);
  process.exit(1);
});
