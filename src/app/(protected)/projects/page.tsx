import { ProjectsView } from "@/features/projects/components/ProjectsView";
import { getProjectsPageData } from "@/features/projects/server/projects-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Projects",
  description: "View AI-detected project workstreams from Teams chats in Workspace.AI.",
});

export default async function ProjectsPage() {
  const projects = await getProjectsPageData();
  return <ProjectsView projects={projects} />;
}
