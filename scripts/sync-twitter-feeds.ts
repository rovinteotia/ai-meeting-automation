import "dotenv/config";
import { syncTwitterFeeds } from "../src/features/feeds/server/syncTwitterFeeds";

async function main() {
  const category = process.argv[2];
  const handle = process.argv[3];

  console.log("=== Twitter Feed Sync ===\n");

  if (category) {
    console.log(`Filtering by category: ${category}`);
  }
  if (handle) {
    console.log(`Filtering by handle: @${handle}`);
  }

  const result = await syncTwitterFeeds({
    concurrency: 3,
    categoryFilter: category,
    handleFilter: handle ? [handle] : undefined,
  });

  console.log("\n=== Summary ===");
  console.log(`Companies checked: ${result.companiesChecked}`);
  console.log(`New tweets: ${result.newTweets}`);
  console.log(`Errors: ${result.errors}`);

  process.exit(0);
}

main().catch((error) => {
  console.error("Twitter sync failed:", error);
  process.exit(1);
});
