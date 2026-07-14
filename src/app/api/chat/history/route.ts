import { NextResponse } from "next/server";
import { getAuthSession } from "@/features/auth/server/session";

export async function GET(): Promise<Response> {
  const session = await getAuthSession();
  
  if (!session?.user?.email) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  const email = session.user.email;

  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};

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
