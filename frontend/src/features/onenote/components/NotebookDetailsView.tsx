"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  FilePlus2,
  FileText,
  FolderPlus,
  Info,
  LayoutPanelLeft,
} from "lucide-react";
import { toast } from "sonner";

import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/ui";
import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";
import {
  createOneNotePageAction,
  createOneNoteSectionAction,
} from "@/features/onenote/server/onenote.action";
import type {
  OneNoteNotebookSummary,
  OneNotePageSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types/onenote.types";
import { ROUTES } from "@/shared/config/constants";

interface NotebookDetailsViewProps {
  notebook: OneNoteNotebookSummary;
  sections: OneNoteSectionSummary[];
  selectedSection: OneNoteSectionSummary | null;
  pages: OneNotePageSummary[];
  selectedPage: OneNotePageSummary | null;
  loadError: string | null;
}

export function NotebookDetailsView({
  notebook,
  sections,
  selectedSection,
  pages,
  selectedPage,
  loadError,
}: NotebookDetailsViewProps) {
  const router = useRouter();
  const [isSectionDialogOpen, setIsSectionDialogOpen] = React.useState(false);
  const [isPageDialogOpen, setIsPageDialogOpen] = React.useState(false);
  const [sectionName, setSectionName] = React.useState("");
  const [pageTitle, setPageTitle] = React.useState("");
  const [isCreatingSection, startCreatingSection] = React.useTransition();
  const [isCreatingPage, startCreatingPage] = React.useTransition();

  const handleCreateSection = () => {
    if (!sectionName.trim() || isCreatingSection) {
      return;
    }

    startCreatingSection(async () => {
      const result = await createOneNoteSectionAction({
        notebookId: notebook.id,
        displayName: sectionName,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create section.");
        return;
      }

      const createdSection = result.section;
      toast.success(`Section "${createdSection?.displayName ?? sectionName}" created.`);
      setSectionName("");
      setIsSectionDialogOpen(false);

      if (createdSection) {
        router.push(buildNotebookDetailHref(notebook.id, createdSection.id));
      } else {
        router.refresh();
      }
    });
  };

  const handleCreatePage = () => {
    if (!selectedSection || !pageTitle.trim() || isCreatingPage) {
      return;
    }

    startCreatingPage(async () => {
      const result = await createOneNotePageAction({
        sectionId: selectedSection.id,
        title: pageTitle,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create page.");
        return;
      }

      toast.success(`Page "${result.page?.title ?? pageTitle}" created.`);
      setPageTitle("");
      setIsPageDialogOpen(false);
      router.refresh();
    });
  };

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
          <div className="border-b border-border/60 p-5 lg:border-r lg:border-b-0">
            <div className="mb-5 flex items-start gap-3">
              <div className="rounded-[18px] bg-amber-100 p-3 text-amber-700">
                <BookOpen className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="line-clamp-2 text-2xl font-bold tracking-tight">
                  {notebook.displayName}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {sections.length} sections
                </p>
              </div>
            </div>

            <Button
              className="mb-4 w-full justify-start gap-2"
              onClick={() => setIsSectionDialogOpen(true)}
            >
              <FolderPlus className="h-4 w-4" />
              Add section
            </Button>

            <div className="space-y-2">
              {sections.length > 0 ? (
                sections.map((section) => {
                  const isActive = section.id === selectedSection?.id;

                  return (
                    <Button
                      key={section.id}
                      variant={isActive ? "secondary" : "ghost"}
                      className="h-auto w-full justify-start rounded-2xl px-4 py-3"
                      asChild
                    >
                      <Link href={buildNotebookDetailHref(notebook.id, section.id)}>
                        <div className="flex w-full items-start gap-3">
                          <LayoutPanelLeft className="mt-0.5 h-4 w-4 shrink-0" />
                          <div className="min-w-0 text-left">
                            <div className="truncate font-medium">{section.displayName}</div>
                            <div className="text-xs text-muted-foreground">
                              Updated {formatRelativeTime(section.lastModifiedDateTime)}
                            </div>
                          </div>
                        </div>
                      </Link>
                    </Button>
                  );
                })
              ) : (
                <EmptyColumnState
                  icon={<LayoutPanelLeft className="h-5 w-5" />}
                  title="No sections yet"
                  description="Create a section to start organizing notes in this notebook."
                />
              )}
            </div>
          </div>

          <div className="border-b border-border/60 p-5 lg:border-r lg:border-b-0">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  {selectedSection?.displayName ?? "Pages"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {pages.length} pages
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setIsPageDialogOpen(true)}
                disabled={!selectedSection}
              >
                <FilePlus2 className="h-4 w-4" />
                Add page
              </Button>
            </div>

            <div className="space-y-2">
              {selectedSection ? (
                pages.length > 0 ? (
                  pages.map((page) => (
                    <div
                      key={page.id}
                      className={`rounded-2xl border px-4 py-3 ${
                        page.id === selectedPage?.id
                          ? "border-primary/30 bg-primary/5"
                          : "border-border/70 bg-background"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{page.title}</div>
                          <div className="text-xs text-muted-foreground">
                            Updated {formatRelativeTime(page.lastModifiedDateTime)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyColumnState
                    icon={<FileText className="h-5 w-5" />}
                    title="No pages in this section"
                    description="Create your first page here and it will appear in this list."
                  />
                )
              ) : (
                <EmptyColumnState
                  icon={<Info className="h-5 w-5" />}
                  title="Select a section"
                  description="Choose or create a section to view its pages."
                />
              )}
            </div>
          </div>

          <div className="p-6">
            {loadError ? (
              <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-none">
                {loadError}
              </Card>
            ) : selectedSection ? (
              selectedPage ? (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <Badge variant="outline">{selectedSection.displayName}</Badge>
                    <h2 className="text-3xl font-bold tracking-tight">
                      {selectedPage.title}
                    </h2>
                    <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
                      This in-app detail screen is now fetching the notebook, its
                      sections, and the pages inside the selected section. We can
                      build the full editable page canvas on top of this next.
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <MetaCard
                      label="Last updated"
                      value={formatRelativeTime(selectedPage.lastModifiedDateTime)}
                    />
                    <MetaCard
                      label="Created"
                      value={formatRelativeTime(selectedPage.createdDateTime)}
                    />
                  </div>

                  {selectedPage.webUrl ? (
                    <Button asChild className="gap-2">
                      <a href={selectedPage.webUrl} target="_blank" rel="noreferrer">
                        <ArrowUpRight className="h-4 w-4" />
                        Open this page in OneNote
                      </a>
                    </Button>
                  ) : null}
                </div>
              ) : (
                <NotebookEmptyCanvas
                  title="This section is empty."
                  description="Create a new page from the middle panel to start filling this notebook."
                />
              )
            ) : (
              <NotebookEmptyCanvas
                title="This notebook is empty."
                description="Create a new section first. Once a section exists, you can add pages and fetch richer notebook details here."
              />
            )}
          </div>
        </div>
      </Card>

      <Dialog open={isSectionDialogOpen} onOpenChange={setIsSectionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create section</DialogTitle>
            <DialogDescription>
              Add a new section inside {notebook.displayName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label htmlFor="section-name" className="text-sm font-medium">
              Section name
            </label>
            <Input
              id="section-name"
              value={sectionName}
              onChange={(event) => setSectionName(event.target.value)}
              placeholder="Example: Sprint Notes"
              maxLength={80}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsSectionDialogOpen(false)}
              disabled={isCreatingSection}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateSection}
              disabled={!sectionName.trim() || isCreatingSection}
            >
              {isCreatingSection ? "Creating..." : "Create Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isPageDialogOpen} onOpenChange={setIsPageDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create page</DialogTitle>
            <DialogDescription>
              Add a new page inside {selectedSection?.displayName ?? "this section"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label htmlFor="page-title" className="text-sm font-medium">
              Page title
            </label>
            <Input
              id="page-title"
              value={pageTitle}
              onChange={(event) => setPageTitle(event.target.value)}
              placeholder="Example: Standup Notes"
              maxLength={120}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsPageDialogOpen(false)}
              disabled={isCreatingPage}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreatePage}
              disabled={!selectedSection || !pageTitle.trim() || isCreatingPage}
            >
              {isCreatingPage ? "Creating..." : "Create Page"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyColumnState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground">
        {icon}
      </div>
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 leading-6">{description}</p>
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

function MetaCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-border/70 bg-background p-4">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function formatRelativeTime(dateString: string | null): string {
  if (!dateString) {
    return "Recently";
  }

  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
