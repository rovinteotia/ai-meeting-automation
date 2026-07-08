import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { getWeeklyTranscriptSummaryById } from "@/features/meetings/server/weekly-transcript-store";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const params = await props.params;
    const record = await getWeeklyTranscriptSummaryById(params.id);

    if (!record || record.user_email !== session.user.email) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({
      pageContent: {
        id: record.id,
        title: record.page_title,
        webUrl: null,
        clientUrl: null,
        createdDateTime: record.created_at,
        lastModifiedDateTime: record.updated_at,
        contentText: "[]", // React components will render dbRecord instead
        dbRecord: record,
      }
    });
  } catch (error) {
    logErrorTrace("Failed to fetch transcript week content", error);
    return NextResponse.json({ error: "Failed to fetch transcript week content" }, { status: 500 });
  }
}
