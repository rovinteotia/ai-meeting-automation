import { FolderKanban, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Project } from "@/types/project";

interface ProjectsGalleryProps {
  projects: Project[];
}

export function ProjectsGallery({ projects }: ProjectsGalleryProps) {
  if (projects.length === 0) {
    return (
      <Card className="rounded-lg border-dashed">
        <CardHeader className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <FolderKanban className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>No projects found</CardTitle>
          <CardDescription>
            Named Teams group chats will appear here when Microsoft Graph returns them for your account.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </section>
  );
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="flex min-w-0 items-center gap-2">
          <FolderKanban className="h-5 w-5 shrink-0 text-primary" />
          <span className="truncate">{project.name}</span>
        </CardTitle>
        <CardDescription>Microsoft Teams group chat</CardDescription>
        <CardAction>
          <Badge variant="secondary">Chat</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
        <MessageSquareText className="h-4 w-4 shrink-0" />
        <span>Available through Graph Chat.Read access.</span>
      </CardContent>
    </Card>
  );
}
