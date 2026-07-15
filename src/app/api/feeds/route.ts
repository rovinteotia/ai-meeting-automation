import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb/mongoose';
import TechBlogFeedModel from '@/server/models/TechBlogFeed';
import ChatSession from '@/server/models/ChatSession';
import { getAuthSession } from '@/features/auth/server/session';
import { logErrorTrace } from '@/shared/observability/error-trace';
import { buildSkillMatchQuery, rankFeeds } from '@/features/feeds/utils/feedRanking';
import { backfillUnanalyzedFeeds } from '@/features/feeds/server/backfillUnanalyzedFeeds';
import type { BlogFeed } from '@/features/feeds/types';

export const maxDuration = 30;

function hasCompletedEvaluation(chat: {
  strengths?: string[];
  weaknesses?: string[];
  skills?: string[];
} | null): boolean {
  return Boolean(
    chat?.strengths?.length &&
    chat?.weaknesses?.length &&
    chat?.skills?.length
  );
}

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    void backfillUnanalyzedFeeds().catch((error) => {
      logErrorTrace("Feed backfill failed:", error);
    });

    const { searchParams } = new URL(request.url);
    const forceAll = searchParams.get("all") === "1";

    const session = await getAuthSession();
    let userSkills: string[] = [];
    let personalized = false;

    if (!forceAll && session?.user?.email) {
      const latestChat = await ChatSession.findOne({ user_email: session.user.email })
        .sort({ updated_at: -1 })
        .lean();

      if (hasCompletedEvaluation(latestChat)) {
        userSkills = latestChat!.skills!;
        personalized = true;
      }
    }

    let combinedFeeds: BlogFeed[] = [];

    if (personalized) {
      const skillQuery = buildSkillMatchQuery(userSkills);
      let matchedFeeds: BlogFeed[] = [];

      if (skillQuery) {
        matchedFeeds = await TechBlogFeedModel.find(skillQuery)
          .sort({ published_at: -1 })
          .limit(50)
          .lean();
      }

      const matchedIds = matchedFeeds.map((feed) => feed._id);
      const limitRemaining = Math.max(0, 50 - matchedFeeds.length);

      const defaultFeeds = limitRemaining > 0
        ? await TechBlogFeedModel.find({ _id: { $nin: matchedIds } })
            .sort({ published_at: -1 })
            .limit(limitRemaining)
            .lean()
        : [];

      combinedFeeds = [...matchedFeeds, ...defaultFeeds] as BlogFeed[];
    } else {
      combinedFeeds = await TechBlogFeedModel.find({})
        .sort({ published_at: -1 })
        .limit(50)
        .lean() as BlogFeed[];
    }

    const rankedFeeds = rankFeeds(combinedFeeds, userSkills);

    return NextResponse.json({
      feeds: rankedFeeds,
      personalized,
      trendingCount: rankedFeeds.filter((feed) => feed.isTrending).length,
    });
  } catch (error) {
    logErrorTrace('Unexpected error fetching feeds:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
