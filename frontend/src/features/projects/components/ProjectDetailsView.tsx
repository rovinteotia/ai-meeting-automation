import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  FolderKanban,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import {
  getParticipantDisplayValues,
  isFallbackProjectSummary,
} from "@/features/projects/lib/project-view";
import type { Project } from "@/features/projects/types";

interface ProjectDetailsViewProps {
  project: Project;
}

type ProjectDetailSection = {
  title: string;
  values: string[];
};

type ProjectMetadataSection = {
  label: string;
  values: string[];
};

export function ProjectDetailsView({ project }: ProjectDetailsViewProps) {
  const showSummary = project.summary.trim().length > 0 && !isFallbackProjectSummary(project.summary);
  const detailSections = getProjectDetailSections(project);
  const metadataSections = getProjectMetadataSections(project);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" className="w-fit rounded-full px-3">
          <Link href="/projects">
            <ArrowLeft className="h-4 w-4" />
            Back to projects
          </Link>
        </Button>

        {project.webUrl ? (
          <Button asChild variant="outline" className="rounded-full px-4">
            <a href={project.webUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
              Open in Teams
            </a>
          </Button>
        ) : null}
      </div>

      <Card className="rounded-[24px] border border-border/70 shadow-none">
        <CardHeader className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="rounded-[16px] bg-foreground text-background p-3">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div className="min-w-0 self-center">
              <CardTitle className="text-3xl leading-tight">{project.name}</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="space-y-6">
            {showSummary ? (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold">Summary</h2>
                <p className="text-sm leading-7 text-muted-foreground">{project.summary}</p>
              </section>
            ) : null}

            {detailSections.length > 0 ? (
              detailSections.map((section) => (
                <ProjectListSection
                  key={section.title}
                  title={section.title}
                  values={section.values}
                />
              ))
            ) : (
              <ProjectListSection
                title="Recent Teams signals"
                values={getRecentTeamsSignals(project)}
              />
            )}

          </div>

          <div className="space-y-4">
            <Card className="rounded-[24px] border-border/70 bg-muted/20 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Project metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {project.projectOwner ? (
                  <InfoBlock label="Project Owner">
                    <p>{project.projectOwner}</p>
                  </InfoBlock>
                ) : null}

                {metadataSections.map((section) => (
                  <InfoBlock key={section.label} label={section.label}>
                    <PillList values={section.values} />
                  </InfoBlock>
                ))}

                <InfoBlock label="People">
                  <PillList values={getParticipantDisplayValues(project)} />
                </InfoBlock>

                <InfoBlock label="Source chats">
                  <ul className="space-y-2">
                    {(project.sourceChatTitles.length ? project.sourceChatTitles : [project.name]).map((title) => (
                      <li
                        key={title}
                        className="rounded-[16px] border border-border/70 bg-background px-3 py-2 text-xs leading-5 text-muted-foreground"
                      >
                        {title}
                      </li>
                    ))}
                  </ul>
                </InfoBlock>

              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


function ProjectListSection({
  title,
  values,
}: {
  title: string;
  values: string[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="space-y-2">
        {values.map((value) => (
          <li
            key={value}
            className="rounded-[16px] border border-border/70 bg-background px-4 py-3 text-sm leading-6 text-muted-foreground"
          >
            {value}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PillList({ values }: { values: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((item) => (
        <li
          key={item}
          className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function getProjectDetailSections(project: Project): ProjectDetailSection[] {
  return [
    { title: "Current work", values: project.currentWork },
    { title: "Next steps", values: project.nextSteps },
    { title: "Blockers", values: project.blockers },
    { title: "Recent highlights", values: project.recentHighlights },
    { title: "Objectives", values: project.objectives },
    { title: "Business outcomes", values: project.businessOutcomes },
  ].filter((section) => section.values.length > 0);
}

function getProjectMetadataSections(project: Project): ProjectMetadataSection[] {
  return [
    { label: "Key capabilities", values: project.keyCapabilities },
    { label: "Tech stack", values: project.techStack },
    { label: "Stakeholders", values: project.stakeholders },
  ].filter((section) => section.values.length > 0);
}

function getRecentTeamsSignals(project: Project): string[] {
  const signalValues = project.signals.map((signal) =>
    signal.detail ? `${signal.label}: ${signal.detail}` : signal.label
  );

  if (signalValues.length > 0) {
    return signalValues;
  }

  const chatCount = project.sourceChatIds.length || project.sourceChatTitles.length || 1;
  return [`This project is linked to ${chatCount} Teams chat${chatCount === 1 ? "" : "s"}.`];
}

function InfoBlock({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="font-medium">{label}</div>
      <div className="text-muted-foreground">{children}</div>
    </section>
  );
}

