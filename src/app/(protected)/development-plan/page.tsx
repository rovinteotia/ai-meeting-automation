import { redirect } from "next/navigation";
import { getAuthSession } from "@/features/auth/server/session";
import { DevelopmentPlanView } from "@/features/development-plan/components/DevelopmentPlanView";
import type { UserCourse } from "@/types/development-plan";
import { ROUTES } from "@/shared/config/constants";
import connectToDatabase from "@/lib/mongodb/mongoose";
import ChatSession from "@/server/models/ChatSession";
import UserCourseModel from "@/server/models/UserCourse";
export const metadata = {
  title: "Development Plan | Workspace.AI",
  description: "Personalized course recommendations to upskill.",
};

export default async function DevelopmentPlanPage() {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    redirect(ROUTES.LOGIN);
  }

  await connectToDatabase();

  // Fetch the latest evaluation data (most recently updated chat session with strengths)
  const latestEval = await ChatSession.findOne({
    user_email: session.user.email,
    strengths: { $ne: null, $not: { $size: 0 } }
  })
    .sort({ updated_at: -1 })
    .lean();

  const strengths = latestEval?.strengths ?? [];
  const weaknesses = latestEval?.weaknesses ?? [];
  const skills = latestEval?.skills ?? [];

  // Fetch saved courses
  const courses = await UserCourseModel.find({ user_email: session.user.email })
    .sort({ created_at: -1 })
    .lean();

  const savedCourses = courses.map(course => {
    return {
      ...course,
      id: course._id.toString()
    };
  }) as unknown as UserCourse[];

  return (
    <DevelopmentPlanView
      strengths={strengths}
      weaknesses={weaknesses}
      skills={skills}
      initialSavedCourses={savedCourses}
    />
  );
}
