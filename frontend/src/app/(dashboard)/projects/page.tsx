import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_CONFIG } from "@/config/constants";
import { ProjectsGallery } from "@/features/projects/ProjectsGallery";
import { getProjects } from "@/features/projects/server/projects.service";
import { GraphAuthError } from "@/server/integrations/graph";
import { requireDashboardSession } from "../_lib/dashboard-auth";

export const metadata: Metadata = {
  title: "Projects",
  description: `View AI-detected project workstreams from Teams chats in ${APP_CONFIG.NAME}.`,
};

export default async function ProjectsPage() {
  const session = await requireDashboardSession();

  let projects = [];

  try {
    projects = await getProjects(session.accessToken);
  } catch (error) {
    if (error instanceof GraphAuthError) {
      redirect("/login");
    }

    throw error;
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Projects</h1>
        <p className="text-muted-foreground text-lg">
          AI-detected project workstreams from your recent Teams group chats. Raw chat messages stay out of the project view.
        </p>
      </header>

      <ProjectsGallery projects={projects} />
    </div>
  );
}
