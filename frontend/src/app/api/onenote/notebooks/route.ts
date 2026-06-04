import { NextResponse } from "next/server";
import { getNotebookPageData } from "@/features/onenote/server/onenote-page";

export async function GET() {
  try {
    const data = await getNotebookPageData(false);
    return NextResponse.json(data);
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load notebooks" },
      { status: 500 }
    );
  }
}
