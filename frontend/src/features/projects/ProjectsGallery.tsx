import type React from "react";
import {
  Activity,
  AlertTriangle,
  ExternalLink,
  FolderKanban,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Project } from "@/features/projects/project.types";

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
            AI did not find high-confidence project workstreams in your recent Teams group chats.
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
  const lastActive = project.messageWindow.lastMessageAt
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(project.messageWindow.lastMessageAt))
    : "Recent chat activity";

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="flex min-w-0 items-center gap-2">
          <FolderKanban className="h-5 w-5 shrink-0 text-primary" />
          <span className="truncate">{project.name}</span>
        </CardTitle>
        <CardDescription>
          {project.classification === "project" ? "Project" : "Workstream"} detected from Teams chat signals
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">{project.confidence}%</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm leading-6 text-muted-foreground">{project.summary}</p>

        <div className="grid gap-3 text-sm">
          <InfoRow
            icon={<Activity className="h-4 w-4" />}
            label="Current work"
            values={project.currentWork}
            emptyValue="No active work identified."
          />
          <InfoRow
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Blockers"
            values={project.blockers}
            emptyValue="No blockers identified."
          />
          <InfoRow
            icon={<Users className="h-4 w-4" />}
            label="People"
            values={project.participants}
            emptyValue="No participants identified."
          />
        </div>

        {project.signals.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="h-4 w-4 text-primary" />
              AI signals
            </div>
            <div className="flex flex-wrap gap-2">
              {project.signals.map((signal) => (
                <Badge
                  key={`${signal.label}-${signal.detail}`}
                  variant="outline"
                  className="h-auto max-w-full whitespace-normal py-1 text-left"
                >
                  {signal.label}: {signal.detail}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
          <span>
            {project.messageWindow.messageCount} recent messages analyzed &middot; {lastActive}
          </span>
          {project.webUrl ? (
            <Button asChild variant="ghost" size="sm" className="h-8 px-2">
              <a href={project.webUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
                Open
              </a>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function InfoRow({
  icon,
  label,
  values,
  emptyValue,
}: {
  icon: React.ReactNode;
  label: string;
  values: string[];
  emptyValue: string;
}) {
  const displayValues = values.length > 0 ? values : [emptyValue];

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 font-medium">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <ul className="space-y-1 text-muted-foreground">
        {displayValues.map((value) => (
          <li key={value} className="leading-5">
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}
