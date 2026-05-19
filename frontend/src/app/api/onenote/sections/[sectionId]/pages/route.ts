import { NextResponse } from "next/server";

import { withDashboardSession } from "@/features/auth/server/session";
import { OneNotePermissionError } from "@/features/onenote/server/onenote.errors";
import { listOneNotePagesForSection } from "@/features/onenote/server/onenote.service";
import { logErrorTrace } from "@/shared/observability/error-trace";

type RouteContext = {
  params: Promise<{
    sectionId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { sectionId } = await context.params;

  try {
    const pages = await withDashboardSession((session) =>
      listOneNotePagesForSection(session.accessToken, sectionId)
    );

    return NextResponse.json({ pages });
  } catch (error) {
    if (error instanceof OneNotePermissionError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    logErrorTrace("GET /api/onenote/sections/[sectionId]/pages failed", error, {
      sectionId,
    });
    return NextResponse.json(
      { error: "We could not load pages for this section right now." },
      { status: 500 }
    );
  }
}
