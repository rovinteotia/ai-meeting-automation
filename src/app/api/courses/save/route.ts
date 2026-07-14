import { getAuthSession } from "@/features/auth/server/session";
import type { CourseSuggestion } from "@/types/development-plan";

export async function POST(req: Request): Promise<Response> {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const course = (await req.json()) as CourseSuggestion;

  if (!course.title || !course.platform) {
    return Response.json({ error: "Invalid course data" }, { status: 400 });
  }

  const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};

  const { data, error } = await supabase
    .from("user_courses")
    .insert([
      {
        user_email: session.user.email,
        title: course.title,
        platform: course.platform,
        description: course.description,
        link: course.link,
        status: "in_progress",
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Failed to save course:", error);
    return Response.json({ error: "Failed to save course" }, { status: 500 });
  }

  return Response.json({ course: data });
}
