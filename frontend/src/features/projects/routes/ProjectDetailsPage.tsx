import { ProjectDetailsView } from "@/features/projects/components/ProjectDetailsView";
import { getProjectDetailsPageData } from "@/features/projects/server/project-details-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Project details",
  description: "Inspect AI-detected project activity, signals, blockers, and participants.",
});

interface ProjectDetailsPageProps {
  params: Promise<{
    projectId: string;
  }>;
}

export default async function ProjectDetailsPage({ params }: ProjectDetailsPageProps) {
  const { projectId } = await params;
  const project = await getProjectDetailsPageData(projectId);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold tracking-tight">Project details</h1>
      </header>

      <ProjectDetailsView project={project} />
    </div>
  );
}
