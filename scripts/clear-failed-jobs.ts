import connectToDatabase from "../src/lib/mongodb/mongoose";
import SyncJobModel from "../src/server/models/SyncJob";

async function clearFailedJobs() {
  await connectToDatabase();
  const result = await SyncJobModel.deleteMany({ status: "failed" });
  console.log(`Cleared ${result.deletedCount} failed jobs from the queue.`);
  process.exit(0);
}

clearFailedJobs();
