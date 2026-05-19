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
import type { Project } from "@/features/projects/types/project-types";

interface ProjectDetailsViewProps {
  project: Project;
}

export function ProjectDetailsView({ project }: ProjectDetailsViewProps) {
  const showSummary = project.summary.trim().length > 0 && !isFallbackProjectSummary(project.summary);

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


            <ProjectListSection
              title="Business Outcomes"
              values={project.businessOutcomes || []}
              emptyValue="No business outcomes mapped."
            />

            <ProjectListSection
              title="Objectives"
              values={project.objectives}
              emptyValue="No project objectives were identified yet."
            />

            <ProjectListSection
              title="Current work"
              values={project.currentWork}
              emptyValue="No current work items detected yet."
            />

            <ProjectListSection
              title="Next steps"
              values={project.nextSteps}
              emptyValue="No next steps were inferred yet."
            />

            <ProjectListSection
              title="Blockers"
              values={project.blockers}
              emptyValue="No blockers detected right now."
            />

          </div>

          <div className="space-y-4">
            <Card className="rounded-[24px] border-border/70 bg-muted/20 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Project metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <InfoBlock label="Project Owner">
                  <p>{project.projectOwner || "Unassigned"}</p>
                </InfoBlock>

                <InfoBlock label="Key Capabilities">
                  <ul className="flex flex-wrap gap-2">
                    {(project.keyCapabilities?.length ? project.keyCapabilities : ["None identified"]).map((item) => (
                      <li key={item} className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground">
                        {item}
                      </li>
                    ))}
                  </ul>
                </InfoBlock>

                <InfoBlock label="Tech Stack">
                  <ul className="flex flex-wrap gap-2">
                    {(project.techStack?.length ? project.techStack : ["Not specified"]).map((item) => (
                      <li key={item} className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground">
                        {item}
                      </li>
                    ))}
                  </ul>
                </InfoBlock>

                <InfoBlock label="Stakeholders">
                  <ul className="flex flex-wrap gap-2">
                    {(project.stakeholders?.length ? project.stakeholders : ["None identified"]).map((item) => (
                      <li key={item} className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground">
                        {item}
                      </li>
                    ))}
                  </ul>
                </InfoBlock>

                <InfoBlock label="People">
                  <ul className="flex flex-wrap gap-2">
                    {getParticipantDisplayValues(project).map((participant) => (
                      <li
                        key={participant}
                        className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground"
                      >
                        {participant}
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
  emptyValue,
}: {
  title: string;
  values: string[];
  emptyValue: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {values.length > 0 ? (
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
      ) : (
        <p className="text-sm text-muted-foreground">{emptyValue}</p>
      )}
    </section>
  );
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

