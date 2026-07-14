import connectToDatabase from "../src/lib/mongodb/mongoose";
import WeeklyTranscriptSummaryModel from "../src/server/models/WeeklyTranscriptSummary";
import MeetingTranscriptInsightModel from "../src/server/models/MeetingTranscriptInsight";

async function clearBrokenSummaries() {
  await connectToDatabase();
  try {
    // Delete the summaries that were created during the buggy phase today
    // Let's delete any WeeklyTranscriptSummary that has an "exception" status in its breakdown
    const summaries = await WeeklyTranscriptSummaryModel.find({
      "transcript_status_breakdown.reason": "exception"
    });
    
    console.log(`Found ${summaries.length} broken weekly summaries.`);
    for (const s of summaries) {
      await WeeklyTranscriptSummaryModel.findByIdAndDelete(s._id);
    }

    console.log("Successfully cleared broken summaries. You can now re-sync.");
  } catch (error) {
    console.log("Error:", error);
  }
  process.exit(0);
}

clearBrokenSummaries();
