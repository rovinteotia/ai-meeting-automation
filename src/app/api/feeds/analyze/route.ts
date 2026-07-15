import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb/mongoose";
import { backfillUnanalyzedFeeds } from "@/features/feeds/server/backfillUnanalyzedFeeds";
import { syncYoutubeFeeds } from "@/features/feeds/server/syncYoutubeFeeds";
import { syncTwitterFeeds } from "@/features/feeds/server/syncTwitterFeeds";
import { logErrorTrace } from "@/shared/observability/error-trace";

export const maxDuration = 60;

export async function POST() {
  try {
    await connectToDatabase();

    const [processed, youtubeSync, twitterSync] = await Promise.all([
      backfillUnanalyzedFeeds(8),
      syncYoutubeFeeds({
        channelBatchSize: 30,
        videosPerChannel: 1,
        concurrency: 5,
      }),
      syncTwitterFeeds({
        concurrency: 3,
      }),
    ]);

    return NextResponse.json({
      success: true,
      processed,
      youtubeProcessed: youtubeSync.processed,
      youtubeChannelsChecked: youtubeSync.channelsChecked,
      twitterProcessed: twitterSync.newTweets,
      twitterCompaniesChecked: twitterSync.companiesChecked,
    });
  } catch (error) {
    logErrorTrace("Feed analyze backfill failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
