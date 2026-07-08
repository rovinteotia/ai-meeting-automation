"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ExternalLink, FolderKanban } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import {
  getParticipantDisplayValues,
  isFallbackProjectSummary,
  getProjectDetailSections,
  getProjectMetadataSections,
  getRecentTeamsSignals,
} from "@/features/projects/lib/project-view";
import type { Project } from "@/features/projects/types";
import { ProjectListSection, PillList, InfoBlock } from "./ProjectDetailComponents";
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store";

interface ProjectDetailsViewProps {
  project: Project;
}

export function ProjectDetailsView({ project }: ProjectDetailsViewProps) {
  const showSummary = project.summary.trim().length > 0 && !isFallbackProjectSummary(project.summary);
  const detailSections = getProjectDetailSections(project);
  const metadataSections = getProjectMetadataSections(project);

  const pathname = usePathname();
  const setOverride = useBreadcrumbStore((state) => state.setOverride);
  const removeOverride = useBreadcrumbStore((state) => state.removeOverride);

  useEffect(() => {
    setOverride(pathname, project.name);
    return () => removeOverride(pathname);
  }, [pathname, project.name, setOverride, removeOverride]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-end gap-3">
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
