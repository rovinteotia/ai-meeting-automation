import { NextResponse } from "next/server";
import { withDashboardSession } from "@/features/auth/server/session";
import { getOneNotePageContent } from "@/features/onenote/server/onenote-service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pageId = url.searchParams.get("pageId");

  if (!pageId) {
    return NextResponse.json(
      { error: "Missing pageId parameter. Use /api/onenote/pages/[pageId] or add ?pageId=..." },
      { status: 400 }
    );
  }

  try {
    const pageContent = await withDashboardSession(async (session) => {
      const { APP_CONFIG } = await import("@/shared/config/constants");
      if (APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
        return await getOneNotePageContent(session.accessToken, pageId);
      } else {
        const { getWeeklyTranscriptSummaryById } = await import("@/features/meetings/server/weekly-transcript-store");
        const summary = await getWeeklyTranscriptSummaryById(pageId);
        if (!summary) throw new Error("Page not found");
        
        return {
          id: summary.id,
          title: summary.page_title,
          webUrl: null,
          clientUrl: null,
          createdDateTime: summary.created_at,
          lastModifiedDateTime: summary.updated_at,
          contentText: "", // UI ignores this when dbRecord is present
          dbRecord: summary,
        };
      }
    });

    return NextResponse.json({ pageContent });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load page content" },
      { status: 500 }
    );
  }
}
