"use client";

import { Loader2 } from "lucide-react";
import { Card, Skeleton } from "@/components/ui";
import { PageEditor } from "@/features/onenote/components/PageEditor";
import { PagesPanel } from "@/features/onenote/components/PagesPanel";
import { SectionsPanel } from "@/features/onenote/components/SectionsPanel";
import { useNotebookDetailsState } from "@/features/onenote/hooks/useNotebookDetailsState";
import { useNotebookSync } from "@/features/onenote/hooks/useNotebookSync";
import { NotebookEmptyCanvas } from "@/features/onenote/components/NotebookEmptyCanvas";
import type { NotebookDetailsPageData } from "@/features/onenote/types";
import { ROUTES } from "@/shared/config/constants";
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export function NotebookDetailsView(data: NotebookDetailsPageData) {
  const { notebook, loadError } = data;

  const {
    localSections,
    isLoadingPages,
    isLoadingPageContent,
    activeSection,
    activePages,
    activePage,
    activePageContent,
    activePagesError,
    activePageError,
    activeSectionId,
    selectSection,
    selectPage,
    handleSectionCreated,
    handlePageCreated,
    handlePageUpdated,
    handlePageDeleted,
    handleSectionCleared,
  } = useNotebookDetailsState(data);
  const setOverride = useBreadcrumbStore((state) => state.setOverride);
  const removeOverride = useBreadcrumbStore((state) => state.removeOverride);

  const { syncProgress, isSyncing, handleSync } = useNotebookSync();

  useEffect(() => {
    const notebookPath = `${ROUTES.NOTEBOOK}/${encodeURIComponent(notebook.displayName)}`;
    setOverride(notebookPath, notebook.displayName);
    return () => removeOverride(notebookPath);
  }, [notebook.displayName, setOverride, removeOverride]);

  return (
    <div className="space-y-8 pb-10">
      <div className="flex items-center justify-end gap-3">
        {isSyncing && syncProgress && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              {syncProgress.processing > 0 ? "Processing" : "Waiting"} &mdash;{" "}
              {syncProgress.completed + syncProgress.failed}/{syncProgress.total}
              {syncProgress.failed > 0 && ` (${syncProgress.failed} failed)`}
            </span>
          </div>
        )}
        <Button onClick={handleSync} disabled={isSyncing}>
          {isSyncing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Syncing...
            </>
          ) : (
            "Sync All Pending Weeks"
          )}
        </Button>
      </div>

      <Card className="rounded-[28px] border border-border/70 shadow-none overflow-hidden">
        <div className="grid h-[calc(100vh-220px)] min-h-[600px] lg:grid-cols-[280px_280px_minmax(0,1fr)]">
          <SectionsPanel
            notebookId={notebook.id}
            notebookName={notebook.displayName}
            sections={localSections}
            selectedSection={activeSection}
            onSectionCreated={handleSectionCreated}
            onSectionSelect={selectSection}
            onSectionCleared={handleSectionCleared}
          />

          <PagesPanel
            selectedSection={activeSection}
            pages={activePages}
            selectedPage={activePage}
            pagesError={activePagesError}
            isLoading={isLoadingPages}
            onPageCreated={(page) => {
              if (activeSectionId) handlePageCreated(activeSectionId, page);
            }}
            onPageDeleted={(pageId) => {
              if (activeSectionId) handlePageDeleted(activeSectionId, pageId);
            }}
            onPageSelect={selectPage}
          />

          <div className="p-6 h-full flex flex-col overflow-hidden">
            {loadError ? (
              <Card className="border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive shadow-none">
                {loadError}
              </Card>
            ) : activeSection ? (
              isLoadingPages || isLoadingPageContent ? (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              ) : activePage ? (
                <PageEditor
                  key={`${activePage.id}:${activePage.lastModifiedDateTime ?? ""}:${activePage.title}`}
                  sectionName={activeSection.displayName}
                  page={activePage}
                  pageContent={activePageContent}
                  pageError={activePageError}
                  onPageUpdated={(pageId, updates) => {
                    if (activeSectionId) handlePageUpdated(activeSectionId, pageId, updates);
                  }}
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
