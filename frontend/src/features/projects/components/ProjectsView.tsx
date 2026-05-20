import { ProjectsGallery } from "@/features/projects/components/ProjectsGallery";
import type { Project } from "@/features/projects/types";

interface ProjectsViewProps {
  projects: Project[];
}

export function ProjectsView({ projects }: ProjectsViewProps) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold tracking-tight">Projects</h1>
      </header>

      <ProjectsGallery projects={projects} />
    </div>
  );
}
