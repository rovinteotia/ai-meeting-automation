import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get("email");

  if (!email) {
    return NextResponse.json(
      { error: "Email parameter is required" },
      { status: 400 }
    );
  }

  const supabase = createServerSupabaseClient();

  const { data: logs, error } = await supabase
    .from("chat_sessions")
    .select("session_id, messages, strengths, weaknesses, created_at, updated_at")
    .eq("user_email", email)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("History fetch error:", error.message);
    return NextResponse.json(
      { error: "Failed to fetch chat history" },
      { status: 500 }
    );
  }

  return NextResponse.json({ logs });
}
