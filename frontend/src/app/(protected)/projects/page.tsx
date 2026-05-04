import type { Metadata } from "next";
import { APP_CONFIG } from "@/config/constants";
import {
  redirectOnGraphAuthError,
  requireDashboardSession,
} from "@/features/auth/server/dashboard-auth";
import { ProjectsGallery } from "@/features/projects/components/ProjectsGallery";
import { getProjects } from "@/features/projects/server/projects.service";

export const metadata: Metadata = {
  title: `Projects | ${APP_CONFIG.NAME}`,
  description: `View AI-detected project workstreams from Teams chats in ${APP_CONFIG.NAME}.`,
};

export default async function ProjectsPage() {
  const session = await requireDashboardSession();

  let projects = [];

  try {
    projects = await getProjects(session.accessToken);
  } catch (error) {
    redirectOnGraphAuthError(error);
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
