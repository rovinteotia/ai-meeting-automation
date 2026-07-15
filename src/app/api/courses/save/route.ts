import { getAuthSession } from "@/features/auth/server/session";
import type { CourseSuggestion } from "@/types/development-plan";
import connectToDatabase from "@/lib/mongodb/mongoose";
import UserCourseModel from "@/server/models/UserCourse";

export async function POST(req: Request): Promise<Response> {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const course = (await req.json()) as CourseSuggestion;

  if (!course.title || !course.platform) {
    return Response.json({ error: "Invalid course data" }, { status: 400 });
  }

  try {
    await connectToDatabase();

    const newCourse = await UserCourseModel.create({
      user_email: session.user.email,
      title: course.title,
      platform: course.platform,
      description: course.description,
      link: course.link,
      status: "in_progress",
    });

    return Response.json({ course: newCourse });
  } catch (error) {
    console.error("Failed to save course:", error);
    return Response.json({ error: "Failed to save course" }, { status: 500 });
  }
}
