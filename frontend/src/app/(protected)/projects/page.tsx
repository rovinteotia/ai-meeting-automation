import type { Metadata } from "next";
import { APP_CONFIG } from "@/config/constants";
import { ProjectsGallery } from "@/features/projects/components/ProjectsGallery";
import { getProjectsPageData } from "@/features/projects/server/projects-page";

export const metadata: Metadata = {
  title: `Projects | ${APP_CONFIG.NAME}`,
  description: `View AI-detected project workstreams from Teams chats in ${APP_CONFIG.NAME}.`,
};

export default async function ProjectsPage() {
  const projects = await getProjectsPageData();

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
