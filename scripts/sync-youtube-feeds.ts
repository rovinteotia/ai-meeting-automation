import "dotenv/config";
import { syncYoutubeFeeds } from "../src/features/feeds/server/syncYoutubeFeeds";

async function main() {
  console.log("Starting YouTube feed sync...");
  console.log("Time:", new Date().toISOString());

  try {
    const result = await syncYoutubeFeeds({
      channelBatchSize: 100,
      videosPerChannel: 2,
      concurrency: 5,
    });

    console.log("\n=== Sync Complete ===");
    console.log(`Channels checked: ${result.channelsChecked}`);
    console.log(`Videos processed: ${result.processed}`);
    console.log(`Next offset: ${result.nextOffset}`);
  } catch (error) {
    console.error("Sync failed:", error);
    process.exit(1);
  }

  process.exit(0);
}

main();
