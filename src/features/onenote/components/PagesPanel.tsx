"use client";

import * as React from "react";
import { FilePlus2, FileText, Info } from "lucide-react";
import { toast } from "sonner";

import { Button, Skeleton } from "@/components/ui";
import { EmptyColumnState } from "@/components/ui/empty-column-state";
import { PageListItem } from "@/features/onenote/components/PageListItem";
import { CreatePageDialog } from "@/features/onenote/components/CreatePageDialog";
import { DeletePageDialog } from "@/features/onenote/components/DeletePageDialog";
import { createOneNotePageAction, deleteOneNotePageAction } from "@/features/onenote/actions/onenote.action";
import type { OneNotePageSummary, OneNoteSectionSummary } from "@/features/onenote/types";

interface PagesPanelProps {
  selectedSection: OneNoteSectionSummary | null;
  pages: OneNotePageSummary[];
  selectedPage: OneNotePageSummary | null;
  pagesError: string | null;
  isLoading?: boolean;
  onPageCreated?: (page: OneNotePageSummary) => void;
  onPageDeleted?: (pageId: string) => void;
  onPageSelect?: (sectionId: string, pageId: string) => void;
}

export function PagesPanel({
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

  const handleCreatePage = (title: string) => {
    if (!selectedSection || !title.trim() || isCreatingPage) return;

    startCreatingPage(async () => {
      const result = await createOneNotePageAction({ sectionId: selectedSection.id, title: title.trim() });
      if (!result.success) { toast.error(result.error ?? "Failed to create page."); return; }
      toast.success(`Page "${result.page?.title ?? title.trim()}" created.`);
      setIsCreateDialogOpen(false);
      if (result.page) onPageCreated?.(result.page);
    });
  };

  const handleDeletePage = () => {
    if (!selectedSection || !pendingDeletePage || isDeletingPage) return;

    const remainingPages = pages.filter((page) => page.id !== pendingDeletePage.id);
    const nextPageId =
      pendingDeletePage.id === selectedPage?.id
        ? (remainingPages[0]?.id ?? null)
        : (selectedPage?.id ?? null);

    startDeletingPage(async () => {
      const result = await deleteOneNotePageAction({ pageId: pendingDeletePage.id });
      if (!result.success) { toast.error(result.error ?? "Failed to delete page."); return; }
      toast.success(`Page "${pendingDeletePage.title}" deleted.`);
      setPendingDeletePage(null);
      onPageDeleted?.(pendingDeletePage.id);
      if (nextPageId) onPageSelect?.(selectedSection.id, nextPageId);
      else onPageSelect?.(selectedSection.id, "");
    });
  };

  return (
    <>
      <div className="flex h-full flex-col border-b border-border/60 p-5 lg:border-r lg:border-b-0">
        <div className="mb-5 flex shrink-0 items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{selectedSection?.displayName ?? "Pages"}</h2>
            <p className="text-sm text-muted-foreground">
              {selectedSection ? `${pages.length} page${pages.length === 1 ? "" : "s"}` : "Select a section first"}
            </p>
          </div>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setIsCreateDialogOpen(true)} disabled={!selectedSection || isLoading}>
            <FilePlus2 className="h-4 w-4" />
            Add page
          </Button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-2 no-scrollbar">
          {selectedSection ? (
            isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-[68px] w-full rounded-2xl" />
                <Skeleton className="h-[68px] w-full rounded-2xl" />
                <Skeleton className="h-[68px] w-full rounded-2xl" />
              </div>
            ) : pagesError ? (
              <EmptyColumnState icon={<Info className="h-5 w-5" />} title="Pages could not load" description={pagesError} />
            ) : pages.length > 0 ? (
              pages.map((page) => (
                <PageListItem
                  key={page.id}
                  page={page}
                  isActive={page.id === selectedPage?.id}
                  onSelect={(pageId) => onPageSelect?.(selectedSection.id, pageId)}
                  onDelete={setPendingDeletePage}
                />
              ))
            ) : (
              <EmptyColumnState icon={<FileText className="h-5 w-5" />} title="No pages in this section" description="Create your first page here and it will appear in this list." />
            )
          ) : (
            <EmptyColumnState icon={<Info className="h-5 w-5" />} title="Select a section" description="Choose or create a section to view its pages." />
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
        onOpenChange={(open) => { if (!open) setPendingDeletePage(null); }}
        pageTitle={pendingDeletePage?.title ?? "this page"}
        isDeleting={isDeletingPage}
        onDelete={handleDeletePage}
      />
    </>
  );
}
