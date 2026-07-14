import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb/mongoose';
import TechBlogFeedModel from '@/server/models/TechBlogFeed';
import { logErrorTrace } from '@/shared/observability/error-trace';

export async function GET() {
  try {
    await connectToDatabase();
    
    const data = await TechBlogFeedModel.find({})
      .sort({ published_at: -1 })
      .limit(50)
      .lean();

    return NextResponse.json(data);
  } catch (error) {
    logErrorTrace('Unexpected error fetching feeds:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
