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
      return await listOneNotePagesForSection(session.accessToken, sectionId);
    });

    return NextResponse.json({ pages });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load pages" },
      { status: 500 }
    );
  }
}
