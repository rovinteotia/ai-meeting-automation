import "dotenv/config";
import * as cheerio from "cheerio";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import TechBlogFeedModel from "../src/server/models/TechBlogFeed";

async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(10000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const $ = cheerio.load(html);

    const og = $('meta[property="og:image"]').attr("content");
    if (og) return og;

    const twitter = $('meta[name="twitter:image"]').attr("content");
    if (twitter) return twitter;

    const firstImg = $("article img, .post-content img, .entry-content img, main img").first().attr("src");
    if (firstImg) return firstImg;

    return null;
  } catch {
    return null;
  }
}

async function main() {
  console.log("Backfilling images for feeds without images...\n");
  await connectToDatabase();

  const feeds = await TechBlogFeedModel.find({
    $or: [{ image_url: { $exists: false } }, { image_url: null }, { image_url: "" }],
  })
    .select("title url company source_type")
    .lean();

  console.log(`Found ${feeds.length} feeds without images`);

  let fixed = 0;
  let failed = 0;

  for (const feed of feeds) {
    process.stdout.write(`Fetching image for "${feed.title.substring(0, 50)}..." ... `);

    const imageUrl = await fetchOgImage(feed.url);
    if (imageUrl) {
      await TechBlogFeedModel.updateOne({ _id: feed._id }, { $set: { image_url: imageUrl } });
      console.log(`OK (${imageUrl.substring(0, 60)}...)`);
      fixed++;
    } else {
      console.log("NO IMAGE FOUND");
      failed++;
    }

    await new Promise((r) => setTimeout(r, 500));
  }

  console.log(`\n=== Done ===`);
  console.log(`Fixed: ${fixed}`);
  console.log(`Failed: ${failed}`);
  process.exit(0);
}

main();
