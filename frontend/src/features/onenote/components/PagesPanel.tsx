"use client";

import * as React from "react";
import { FilePlus2, FileText, Info, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button, Skeleton } from "@/components/ui";
import { CreatePageDialog } from "@/features/onenote/components/CreatePageDialog";
import { DeletePageDialog } from "@/features/onenote/components/DeletePageDialog";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import { createOneNotePageAction, deleteOneNotePageAction } from "@/features/onenote/actions/onenote.action";
import type {
  OneNotePageSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types";

interface PagesPanelProps {
  notebookId: string;
  selectedSection: OneNoteSectionSummary | null;
  pages: OneNotePageSummary[];
  selectedPage: OneNotePageSummary | null;
  pagesError: string | null;
  isLoading?: boolean;
  /** Called immediately after a page is created (optimistic). */
  onPageCreated?: (page: OneNotePageSummary) => void;
  /** Called immediately after a page is deleted (optimistic). */
  onPageDeleted?: (pageId: string) => void;
  onPageSelect?: (sectionId: string, pageId: string) => void;
}

export function PagesPanel({
  notebookId,
  selectedSection,
  pages,
  selectedPage,
  pagesError,
  isLoading = false,
  onPageCreated,
  onPageDeleted,
  onPageSelect,
}: PagesPanelProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [pendingDeletePage, setPendingDeletePage] = React.useState<OneNotePageSummary | null>(null);
  const [isCreatingPage, startCreatingPage] = React.useTransition();
  const [isDeletingPage, startDeletingPage] = React.useTransition();

  // Optimistic local list — seeded from pages prop
  const [localPages, setLocalPages] = React.useState<OneNotePageSummary[]>(pages);
  const deletedPageIdsRef = React.useRef<Set<string>>(new Set());

  // Sync with pages prop when it changes
  React.useEffect(() => {
    setLocalPages(pages.filter((p) => !deletedPageIdsRef.current.has(p.id)));
  }, [pages]);

  const handleCreatePage = (title: string) => {
    if (!selectedSection || !title.trim() || isCreatingPage) {
      return;
    }

    startCreatingPage(async () => {
      const result = await createOneNotePageAction({
        sectionId: selectedSection.id,
        title: title.trim(),
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create page.");
        return;
      }

      toast.success(`Page "${result.page?.title ?? title.trim()}" created.`);
      setIsCreateDialogOpen(false);

      // Optimistic update: show the new page immediately.
      if (result.page) {
        setLocalPages((prev) =>
          prev.some((p) => p.id === result.page!.id)
            ? prev
            : [...prev, result.page!]
        );
        onPageCreated?.(result.page);
      }
    });
  };

  const handleDeletePage = () => {
    if (!selectedSection || !pendingDeletePage || isDeletingPage) {
      return;
    }

    const remainingPages = localPages.filter((page) => page.id !== pendingDeletePage.id);
    const nextPageId =
      pendingDeletePage.id === selectedPage?.id
        ? (remainingPages[0]?.id ?? null)
        : (selectedPage?.id ?? null);

    startDeletingPage(async () => {
      const result = await deleteOneNotePageAction({
        pageId: pendingDeletePage.id,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to delete page.");
        return;
      }

      toast.success(`Page "${pendingDeletePage.title}" deleted.`);
      setPendingDeletePage(null);

      // Optimistic removal: remove the deleted page immediately.
      deletedPageIdsRef.current.add(pendingDeletePage.id);
      setLocalPages((prev) => prev.filter((p) => p.id !== pendingDeletePage.id));
      
      onPageDeleted?.(pendingDeletePage.id);

      if (nextPageId) {
        onPageSelect?.(selectedSection.id, nextPageId);
      } else {
        onPageSelect?.(selectedSection.id, "");
      }
    });
  };

  return (
    <>
      <div className="border-b border-border/60 p-5 lg:border-r lg:border-b-0">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{selectedSection?.displayName ?? "Pages"}</h2>
            <p className="text-sm text-muted-foreground">
              {selectedSection ? `${localPages.length} page${localPages.length === 1 ? "" : "s"}` : "Select a section first"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => setIsCreateDialogOpen(true)}
            disabled={!selectedSection || isLoading}
          >
            <FilePlus2 className="h-4 w-4" />
            Add page
          </Button>
        </div>

        <div className="space-y-2">
          {selectedSection ? (
            isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-[68px] w-full rounded-2xl" />
                <Skeleton className="h-[68px] w-full rounded-2xl" />
                <Skeleton className="h-[68px] w-full rounded-2xl" />
              </div>
            ) : pagesError ? (
              <EmptyColumnState
                icon={<Info className="h-5 w-5" />}
                title="Pages could not load"
                description={pagesError}
              />
            ) : localPages.length > 0 ? (
              localPages.map((page) => {
                const isActive = page.id === selectedPage?.id;

                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => onPageSelect?.(selectedSection.id, page.id)}
                    className={`block w-full rounded-2xl border px-4 py-3 text-left transition-colors ${
                      isActive
                        ? "border-primary/30 bg-primary/5"
                        : "border-border/70 bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="group/page flex items-start gap-3">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{page.title}</div>
                        <div className="text-xs text-muted-foreground">
                          Updated {formatRelativeTime(page.lastModifiedDateTime)}
                        </div>
                      </div>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          setPendingDeletePage(page);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            setPendingDeletePage(page);
                          }
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition hover:bg-muted group-hover/page:opacity-100"
                        aria-label={`Delete ${page.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                );
              })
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

      <CreatePageDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        sectionName={selectedSection?.displayName ?? "this section"}
        isCreating={isCreatingPage}
        onCreate={handleCreatePage}
      />

      <DeletePageDialog
        open={Boolean(pendingDeletePage)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDeletePage(null);
          }
        }}
        pageTitle={pendingDeletePage?.title ?? "this page"}
        isDeleting={isDeletingPage}
        onDelete={handleDeletePage}
      />
    </>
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
