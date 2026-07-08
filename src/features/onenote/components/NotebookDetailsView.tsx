"use client";

import { Info, Loader2 } from "lucide-react";
import { Card, Skeleton } from "@/components/ui";
import { PageEditor } from "@/features/onenote/components/PageEditor";
import { PagesPanel } from "@/features/onenote/components/PagesPanel";
import { SectionsPanel } from "@/features/onenote/components/SectionsPanel";
import { useNotebookDetailsState } from "@/features/onenote/hooks/useNotebookDetailsState";
import type { NotebookDetailsPageData } from "@/features/onenote/types";
import { ROUTES } from "@/shared/config/constants";
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store";
import { useEffect, useState, useRef } from "react";

import { triggerPendingWeeklySyncAction } from "@/features/meetings/actions/sync.action";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type SyncProgress = {
  isRunning: boolean;
  isComplete: boolean;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
};

const POLL_INTERVAL_MS = 3_000;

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

  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }

  function startPolling() {
    if (pollingRef.current) return;
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/sync/status");
        if (!res.ok) {
          stopPolling();
          return;
        }
        const status: SyncProgress = await res.json();
        setSyncProgress(status);
        if (status.isComplete || (!status.isRunning && status.total > 0)) {
          stopPolling();
          setIsSyncing(false);
          toast.success(
            `Sync complete: ${status.completed} succeeded, ${status.failed} failed`,
            { duration: 5000 }
          );
          window.location.reload();
        }
      } catch {
        stopPolling();
        setIsSyncing(false);
      }
    }, POLL_INTERVAL_MS);
  }

  useEffect(() => {
    return () => stopPolling();
  }, []);

  useEffect(() => {
    const notebookPath = `${ROUTES.NOTEBOOK}/${notebook.id}`;
    setOverride(notebookPath, notebook.displayName);
    return () => removeOverride(notebookPath);
  }, [notebook.id, notebook.displayName, setOverride, removeOverride]);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncProgress(null);

    toast.loading("Planning sync segments...");

    try {
      const result = await triggerPendingWeeklySyncAction();
      toast.dismiss();

      if (!result.success || "error" in result) {
        const errorMsg = "error" in result ? result.error : "Unknown error";
        toast.error(`Sync failed: ${errorMsg}`);
        setIsSyncing(false);
        return;
      }

      if (result.queueCount === 0) {
        toast.info(result.message || "No pending segments to sync");
        setIsSyncing(false);
        return;
      }

      toast.success(`Planned ${result.queueCount} segment(s). Starting...`);

      const kickRes = await fetch("/api/sync/kickstart", { method: "POST" });
      if (kickRes.ok) {
        startPolling();
      } else {
        setIsSyncing(false);
        toast.error("Failed to start sync processing chain");
      }
    } catch (error) {
      toast.dismiss();
      toast.error(error instanceof Error ? error.message : "Sync failed unexpectedly");
      setIsSyncing(false);
    }
  };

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
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
