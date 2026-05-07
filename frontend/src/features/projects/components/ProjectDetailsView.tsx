import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  FolderKanban,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import {
  formatProjectDate,
  getParticipantDisplayValues,
  isFallbackProjectSummary,
} from "@/features/projects/lib/project-view";
import type { Project } from "@/features/projects/project.types";

interface ProjectDetailsViewProps {
  project: Project;
}

export function ProjectDetailsView({ project }: ProjectDetailsViewProps) {
  const showSummary = project.summary.trim().length > 0 && !isFallbackProjectSummary(project.summary);
  const healthTone = getProjectHealthTone(project.health);
  const healthLabel = getProjectHealthLabel(project.health);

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

      <Card className="rounded-3xl border-border/70 shadow-sm">
        <CardHeader className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div className="min-w-0 space-y-2">
              <CardTitle className="text-3xl leading-tight">{project.name}</CardTitle>
              <CardDescription className="text-sm leading-6">
                AI-detected project workspace with confidence score of{" "}
                {Math.round(project.confidence)}%.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs uppercase">
              {project.classification}
            </Badge>
            <Badge className={healthTone}>{healthLabel}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1 text-xs">
              {project.source === "teams-chat" ? "Teams chat" : project.source}
            </Badge>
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

            {project.contextSummary && (
              <section className="space-y-3 rounded-2xl bg-primary/5 p-5 border border-primary/10">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">Knowledge Context</h2>
                </div>
                <p className="text-sm leading-7 text-muted-foreground">{project.contextSummary}</p>
                {project.knowledgeSources && project.knowledgeSources.length > 0 && (
                  <div className="mt-4 border-t border-primary/10 pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sources</p>
                    <ul className="flex flex-wrap gap-2">
                      {project.knowledgeSources.map((source) => (
                        <li key={source.path}>
                          <Badge variant="outline" className="rounded-full bg-background font-normal text-xs px-2.5 py-1">
                            {source.title}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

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

            <section className="space-y-3">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                AI signals
              </div>

              {project.signals.length > 0 ? (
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
              ) : (
                <p className="text-sm text-muted-foreground">
                  No AI signals are available for this project yet.
                </p>
              )}
            </section>
          </div>

          <div className="space-y-4">
            <Card className="rounded-2xl border-border/70 bg-muted/20 shadow-none">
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

                <InfoBlock label="Messages analyzed">
                  <p>{project.messageWindow.messageCount}</p>
                </InfoBlock>

                <InfoBlock label="Created">
                  <p>{formatProjectDate(project.createdDateTime)}</p>
                </InfoBlock>

                <InfoBlock label="Last updated">
                  <p>{formatProjectDate(project.lastUpdatedDateTime)}</p>
                </InfoBlock>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function getProjectHealthLabel(health: Project["health"]): string {
  switch (health) {
    case "on-track":
      return "On track";
    case "at-risk":
      return "At risk";
    case "blocked":
      return "Blocked";
    default:
      return "Needs review";
  }
}

function getProjectHealthTone(health: Project["health"]): string {
  switch (health) {
    case "on-track":
      return "rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700";
    case "at-risk":
      return "rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700";
    case "blocked":
      return "rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700";
    default:
      return "rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700";
  }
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
              className="rounded-2xl border border-border/70 bg-background px-4 py-3 text-sm leading-6 text-muted-foreground"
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
