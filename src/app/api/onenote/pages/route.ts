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
      return await getOneNotePageContent(session.accessToken, pageId);
    });

    return NextResponse.json({ pageContent });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load page content" },
      { status: 500 }
    );
  }
}
