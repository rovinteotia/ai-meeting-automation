import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_CONFIG } from "@/config/constants";
import { ProjectsGallery } from "@/features/projects/ProjectsGallery";
import { GraphAuthError } from "@/services/graph";
import { getProjects } from "@/services/projects";
import { requireDashboardSession } from "../_lib/dashboard-auth";

export const metadata: Metadata = {
  title: "Projects",
  description: `View Teams group chats as ${APP_CONFIG.NAME} project workspaces.`,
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
          Teams group chats connected to your signed-in Microsoft account.
        </p>
      </header>

      <ProjectsGallery projects={projects} />
    </div>
  );
}
