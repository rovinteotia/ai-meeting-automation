import type React from "react";
import {
  ExternalLink,
  FolderKanban,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
    <section className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </section>
  );
}

function isFallbackProjectSummary(summary: string): boolean {
  const normalizedSummary = summary.trim().toLocaleLowerCase();

  return (
    normalizedSummary.startsWith("recent chat activity suggests active delivery work around") &&
    normalizedSummary.includes("this project was identified using deterministic activity signals")
  );
}

function normalizeProjectManagerName(projectOwner?: string | null): string | null {
  const normalizedOwner = projectOwner?.replace(/\s*\(Project Manager\)\s*$/i, "").trim();
  return normalizedOwner ? normalizedOwner : null;
}

function getParticipantDisplayValues(project: Project): string[] {
  const projectManagerName = normalizeProjectManagerName(project.projectOwner);
  if (!projectManagerName) {
    return project.participants;
  }

  const managerLabel = `${projectManagerName} (Project Manager)`;
  let managerFound = false;

  const participants = project.participants.map((participant) => {
    const normalizedParticipant = participant
      .replace(/\s*\(Project Manager\)\s*$/i, "")
      .trim()
      .toLocaleLowerCase();

    if (normalizedParticipant === projectManagerName.toLocaleLowerCase()) {
      managerFound = true;
      return managerLabel;
    }

    return participant;
  });

  if (!managerFound) {
    return [managerLabel, ...participants];
  }

  return participants;
}

function ProjectCard({ project }: { project: Project }) {
  const showSummary = project.summary.trim().length > 0 && !isFallbackProjectSummary(project.summary);

  return (
    <Card className="h-fit self-start rounded-2xl border-border/70 shadow-sm">
      <CardHeader className="space-y-3 pb-4">
        <CardTitle className="flex min-w-0 items-start gap-3 text-xl leading-7">
          <FolderKanban className="h-5 w-5 shrink-0 text-primary" />
          <span className="line-clamp-2">{project.name}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {showSummary ? (
          <p className="text-sm leading-7 text-muted-foreground">{project.summary}</p>
        ) : null}

        <div className="grid gap-3 text-sm">
          <InfoRow
            icon={<Users className="h-4 w-4" />}
            label="People"
            values={getParticipantDisplayValues(project)}
            emptyValue="No participants identified."
          />
        </div>

        {project.signals.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="h-4 w-4 text-primary" />
              AI signals
            </div>
            <div className="flex flex-wrap gap-2.5">
              {project.signals.map((signal) => (
                <Badge
                  key={`${signal.label}-${signal.detail}`}
                  variant="outline"
                  className="h-auto max-w-full rounded-full border-border/70 px-3 py-1.5 text-left text-xs font-normal leading-5"
                >
                  {signal.label}: {signal.detail}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end border-t pt-4 text-xs text-muted-foreground">
          {project.webUrl ? (
            <Button asChild variant="ghost" size="sm" className="h-8 rounded-full px-3">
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
    <div className="space-y-2">
      <div className="flex items-center gap-2 font-medium">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <ul className="flex flex-wrap gap-2 text-muted-foreground">
        {displayValues.map((value) => (
          <li
            key={value}
            className="rounded-full border border-border/70 bg-muted/30 px-3 py-1 text-xs leading-5"
          >
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}
