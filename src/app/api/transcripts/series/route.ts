import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth-options";
import { listDistinctSeries } from "@/features/meetings/server/weekly-transcript-store";
import { logErrorTrace } from "@/shared/observability/error-trace";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const series = await listDistinctSeries(session.user.email);
    
    const mapped = series.map((s) => ({
      id: s.series_key,
      displayName: s.section_name,
      isDefault: false,
      pagesUrl: null,
      parentNotebookId: null,
      parentSectionGroupId: null,
    }));

    return NextResponse.json({ sections: mapped });
  } catch (error) {
    logErrorTrace("Failed to fetch transcript series", error);
    return NextResponse.json({ error: "Failed to fetch transcript series" }, { status: 500 });
  }
}
