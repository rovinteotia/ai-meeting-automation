import "dotenv/config";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import TechBlogFeedModel from "../src/server/models/TechBlogFeed";

async function main() {
  await connectToDatabase();

  const result = await TechBlogFeedModel.updateMany(
    { title: { $regex: /\.\.\.$/ } },
    [{ $set: { title: { $replaceAll: { input: "$title", find: "...", replacement: "" } } } }]
  );

  console.log(`Cleaned ${result.modifiedCount} titles with trailing "..."`);

  const result2 = await TechBlogFeedModel.updateMany(
    { title: { $regex: /…$/ } },
    [{ $set: { title: { $replaceAll: { input: "$title", find: "…", replacement: "" } } } }]
  );

  console.log(`Cleaned ${result2.modifiedCount} titles with trailing "…"`);

  process.exit(0);
}

main().catch((error) => {
  console.error("Clean failed:", error);
  process.exit(1);
});
