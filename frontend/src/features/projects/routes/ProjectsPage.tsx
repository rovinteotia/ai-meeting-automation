import { ProjectsGallery } from "@/features/projects/components/ProjectsGallery";
import { getProjectsPageData } from "@/features/projects/server/pages/projects.page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Projects",
  description: "View AI-detected project workstreams from Teams chats in Workspace.AI.",
});

export default async function ProjectsPage() {
  const projects = await getProjectsPageData();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold tracking-tight">Projects</h1>
      </header>

      <ProjectsGallery projects={projects} />
    </div>
  );
}
