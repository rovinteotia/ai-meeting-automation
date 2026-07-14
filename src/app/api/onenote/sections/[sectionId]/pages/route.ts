import { NextResponse } from "next/server";
import { withDashboardSession } from "@/features/auth/server/session";
import { listOneNotePagesForSection } from "@/features/onenote/server/onenote-service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sectionId: string }> }
) {
  try {
    const { sectionId } = await params;
    if (!sectionId) {
      return NextResponse.json({ error: "Missing sectionId parameter" }, { status: 400 });
    }

    const pages = await withDashboardSession(async (session) => {
      const { APP_CONFIG } = await import("@/shared/config/constants");
      
      if (APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
        return await listOneNotePagesForSection(session.accessToken, sectionId);
      } else {
        const { getWeeklyTranscriptSummaries } = await import("@/features/meetings/server/weekly-transcript-store");
        const userEmail = session.user?.email;
        if (!userEmail) throw new Error("Unauthorized");
        
        const summaries = await getWeeklyTranscriptSummaries(userEmail, sectionId);
        return summaries.map(s => ({
          id: s.id,
          title: s.page_title,
          webUrl: null,
          clientUrl: null,
          createdDateTime: s.created_at,
          lastModifiedDateTime: s.updated_at,
        }));
      }
    });

    return NextResponse.json({ pages });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load pages" },
      { status: 500 }
    );
  }
}
