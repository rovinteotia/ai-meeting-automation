import { getAuthSession } from "@/features/auth/server/session";
import { EvaluationPage } from "@/features/evaluation/EvaluationPage";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";
import { redirect } from "next/navigation";
import { ROUTES } from "@/shared/config/constants";

export const metadata = createPageMetadata({
  title: "Self Evaluation",
  description: "Complete your self-evaluation and get AI-powered strengths and weaknesses analysis.",
});

export default async function EvaluationRoute() {
  const session = await getAuthSession();

  if (!session?.user?.email) {
    redirect(ROUTES.LOGIN);
  }

  return <EvaluationPage userEmail={session.user.email} />;
}
