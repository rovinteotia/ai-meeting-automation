import { redirect } from "next/navigation";
import { getAuthSession } from "@/features/auth/server/session";
import { DevelopmentPlanView } from "@/features/development-plan/components/DevelopmentPlanView";
import type { UserCourse } from "@/types/development-plan";
import { ROUTES } from "@/shared/config/constants";

export const metadata = {
  title: "Development Plan | Workspace.AI",
  description: "Personalized course recommendations to upskill.",
};

export default async function DevelopmentPlanPage() {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    redirect(ROUTES.LOGIN);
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

  // Fetch the latest evaluation data (most recently updated chat session with strengths)
  const { data: latestEval } = await supabase
    .from("chat_sessions")
    .select("strengths, weaknesses")
    .eq("user_email", session.user.email)
    .not("strengths", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .single();

  const strengths = latestEval?.strengths ?? [];
  const weaknesses = latestEval?.weaknesses ?? [];

  // Fetch saved courses
  const { data: courses } = await supabase
    .from("user_courses")
    .select("*")
    .eq("user_email", session.user.email)
    .order("created_at", { ascending: false });

  const savedCourses = (courses as UserCourse[]) ?? [];

  return (
    <DevelopmentPlanView
      strengths={strengths}
      weaknesses={weaknesses}
      initialSavedCourses={savedCourses}
    />
  );
}
