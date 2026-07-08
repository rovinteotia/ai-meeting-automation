"use client";

import * as React from "react";
import { LibraryBig, Plus } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { useNotebookWorkspaceActions } from "@/features/onenote/hooks/useNotebookWorkspaceActions";
import { NotebookCard } from "@/features/onenote/components/NotebookCard";
import { EmptyNotebookState } from "@/features/onenote/components/EmptyNotebookState";
import { NotebookDialogs } from "@/features/onenote/components/NotebookDialogs";
import type { OneNoteNotebookSummary } from "@/features/onenote/types";
import { APP_CONFIG } from "@/shared/config/constants";

interface NotebookWorkspaceViewProps {
  notebooks: OneNoteNotebookSummary[];
  workspaceNotebookName: string;
  loadError: string | null;
}

export function NotebookWorkspaceView({
  notebooks,
  loadError,
}: NotebookWorkspaceViewProps) {
  // Local optimistic state — seeded from the server prop.
  const [localNotebooks, setLocalNotebooks] = React.useState<OneNoteNotebookSummary[]>(notebooks);
  // Track IDs that have been optimistically deleted, so we can filter
  // them out when the server prop re-hydrates after router.refresh().
  const deletedIdsRef = React.useRef<Set<string>>(new Set());

  const [isLoading, setIsLoading] = React.useState(() => notebooks.length === 0 && !loadError);
  const [error, setError] = React.useState<string | null>(loadError);

  React.useEffect(() => {
    const timeoutId = setTimeout(() => setError(loadError), 0);
    return () => clearTimeout(timeoutId);
  }, [loadError]);

  React.useEffect(() => {
    if (notebooks && notebooks.length > 0) {
      setLocalNotebooks(
        notebooks.filter((nb) => !deletedIdsRef.current.has(nb.id))
      );
    }
  }, [notebooks]);

  const fetchNotebooks = React.useCallback((showSkeleton = false) => {
    if (showSkeleton) {
      setIsLoading(true);
    }
    fetch("/api/onenote/notebooks")
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to load notebooks list.");
        }
        return res.json();
      })
      .then((data) => {
        if (data.loadError) {
          setError(data.loadError);
        } else {
          setLocalNotebooks(
            (data.notebooks || []).filter((nb: OneNoteNotebookSummary) => !deletedIdsRef.current.has(nb.id))
          );
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load notebooks.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  React.useEffect(() => {
    if (notebooks.length === 0 && !loadError) {
      const showSkeleton = localNotebooks.length === 0;
      const timeoutId = setTimeout(() => fetchNotebooks(showSkeleton), 0);
      return () => clearTimeout(timeoutId);
    }
  }, [notebooks.length, loadError, fetchNotebooks, localNotebooks.length]);

  const handleNotebookCreated = React.useCallback((notebook: OneNoteNotebookSummary) => {
    setLocalNotebooks((prev) =>
      prev.some((nb) => nb.id === notebook.id)
        ? prev
        : [...prev, notebook].sort((a, b) => a.displayName.localeCompare(b.displayName))
    );
  }, []);

  const handleNotebookRenamed = React.useCallback((updated: OneNoteNotebookSummary) => {
    setLocalNotebooks((prev) =>
      prev
        .map((nb) => (nb.id === updated.id ? updated : nb))
        .sort((a, b) => a.displayName.localeCompare(b.displayName))
    );
  }, []);

  const handleNotebookDeleted = React.useCallback((notebookId: string) => {
    deletedIdsRef.current.add(notebookId);
    setLocalNotebooks((prev) => prev.filter((nb) => nb.id !== notebookId));
  }, []);

  const notebookActions = useNotebookWorkspaceActions({
    onNotebookCreated: handleNotebookCreated,
    onNotebookRenamed: handleNotebookRenamed,
    onNotebookDeleted: handleNotebookDeleted,
  });

  return (
    <div className="flex flex-col gap-8 pb-10 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm">
              <LibraryBig className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Notebook</h1>
              <p className="text-muted-foreground">
                Browse and create your OneNote notebooks from Workspace.AI.
              </p>
            </div>
          </div>
        </div>

        {APP_CONFIG.ONENOTE_PUBLISHING_ENABLED && (
          <Button
            className="gap-2 self-start shadow-sm sm:self-auto"
            onClick={() => notebookActions.create.setIsOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span>Create New Notebook</span>
          </Button>
        )}
      </div>

      {error ? (
        <Card className="border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive shadow-sm">
          {error}
        </Card>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">My Notebooks</h2>
          <Badge variant="outline">
            {isLoading ? "..." : `${localNotebooks.length} total`}
          </Badge>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Skeleton className="h-[200px] w-full rounded-2xl" />
            <Skeleton className="h-[200px] w-full rounded-2xl" />
            <Skeleton className="h-[200px] w-full rounded-2xl" />
            <Skeleton className="h-[200px] w-full rounded-2xl" />
          </div>
        ) : localNotebooks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {localNotebooks.map((notebook) => (
              <NotebookCard
                key={notebook.id}
                notebook={notebook}
                onRename={notebookActions.rename.openDialog}
                onDelete={notebookActions.remove.setNotebook}
              />
            ))}
          </div>
        ) : (
          <EmptyNotebookState onCreate={() => notebookActions.create.setIsOpen(true)} />
        )}
      </section>

      <NotebookDialogs notebookActions={notebookActions} />
    </div>
  );
}
