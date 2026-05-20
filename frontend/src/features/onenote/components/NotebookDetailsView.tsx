"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Info } from "lucide-react";

import { Button, Card } from "@/components/ui";
import { PageEditor } from "@/features/onenote/components/PageEditor";
import { PagesPanel } from "@/features/onenote/components/PagesPanel";
import { SectionsPanel } from "@/features/onenote/components/SectionsPanel";
import type { NotebookDetailsPageData } from "@/features/onenote/types";
import { ROUTES } from "@/shared/config/constants";

export function NotebookDetailsView({
  notebook,
  sections,
  pages,
  selectedSection,
  selectedPage,
  selectedPageContent,
  loadError,
  pagesError,
  pageError,
}: NotebookDetailsPageData) {
  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" className="w-fit rounded-full px-3">
          <Link href={ROUTES.NOTEBOOK}>
            <ArrowLeft className="h-4 w-4" />
            Back to notebooks
          </Link>
        </Button>

        {notebook.webUrl ? (
          <Button asChild variant="outline" className="rounded-full px-4">
            <a href={notebook.webUrl} target="_blank" rel="noreferrer">
              <ArrowUpRight className="h-4 w-4" />
              Open in OneNote Web
            </a>
          </Button>
        ) : null}
      </div>

      <Card className="rounded-[28px] border border-border/70 shadow-none">
        <div className="grid min-h-[680px] lg:grid-cols-[280px_280px_minmax(0,1fr)]">
          <SectionsPanel
            notebookId={notebook.id}
            notebookName={notebook.displayName}
            sections={sections}
            selectedSection={selectedSection}
            selectedPageId={selectedPage?.id ?? null}
          />

          <PagesPanel
            notebookId={notebook.id}
            selectedSection={selectedSection}
            pages={pages}
            selectedPage={selectedPage}
            pagesError={pagesError}
          />

          <div className="p-6">
            {loadError ? (
              <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-none">
                {loadError}
              </Card>
            ) : selectedSection ? (
              selectedPage ? (
                <PageEditor
                  key={`${selectedPage.id}:${selectedPage.lastModifiedDateTime ?? ""}:${selectedPage.title}`}
                  sectionName={selectedSection.displayName}
                  page={selectedPage}
                  pageContent={selectedPageContent}
                  pageError={pageError}
                />
              ) : (
                <NotebookEmptyCanvas
                  title="Select a page"
                  description="Choose a page from this section or create a new one to start writing."
                />
              )
            ) : (
              <NotebookEmptyCanvas
                title="Select a section"
                description="Choose a section from the left to view its pages and edit notes."
              />
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function NotebookEmptyCanvas({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[420px] flex-col items-start justify-start gap-4 rounded-[24px] border border-dashed border-border/80 bg-muted/10 p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <Info className="h-6 w-6" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
}
