import { NextResponse } from "next/server";
import { getAuthSession } from "@/features/auth/server/session";
import connectToDatabase from "@/lib/mongodb/mongoose";
import ChatSession from "@/server/models/ChatSession";

export async function GET(): Promise<Response> {
  const session = await getAuthSession();
  
  if (!session?.user?.email) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  const email = session.user.email;

  try {
    await connectToDatabase();

    const logs = await ChatSession.find({ user_email: email })
      .select("session_id messages strengths weaknesses skills created_at updated_at")
      .sort({ updated_at: -1 })
      .lean();

    return NextResponse.json({ logs });
  } catch (error: any) {
    console.error("History fetch error:", error.message);
    return NextResponse.json(
      { error: "Failed to fetch chat history" },
      { status: 500 }
    );
  }
}
