import connectToDatabase from "../src/lib/mongodb/mongoose";
import MeetingTranscriptInsightModel from "../src/server/models/MeetingTranscriptInsight";

async function dropLegacyIndex() {
  await connectToDatabase();
  try {
    await MeetingTranscriptInsightModel.collection.dropIndex("id_1");
    console.log("Successfully dropped legacy id_1 index");
  } catch (error) {
    console.log("Index might not exist or another error:", error);
  }
  process.exit(0);
}

dropLegacyIndex();
