"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Edit3,
  LibraryBig,
  Loader2,
  MoreHorizontal,
  Plus,
  Share2,
  Star,
  Trash2,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Skeleton,
} from "@/components/ui";
import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import { useNotebookWorkspaceActions } from "@/features/onenote/hooks/useNotebookWorkspaceActions";
import type { OneNoteNotebookSummary } from "@/features/onenote/types";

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
  // We mutate this immediately on create/rename/delete so the UI
  // doesn't flicker or show stale data while Graph API catches up.
  const [localNotebooks, setLocalNotebooks] = React.useState<OneNoteNotebookSummary[]>(notebooks);
  // Track IDs that have been optimistically deleted, so we can filter
  // them out when the server prop re-hydrates after router.refresh().
  const deletedIdsRef = React.useRef<Set<string>>(new Set());

  // Client-side loading and error states
  const [isLoading, setIsLoading] = React.useState(() => notebooks.length === 0 && !loadError);
  const [error, setError] = React.useState<string | null>(loadError);

  // Sync server prop changes
  React.useEffect(() => {
    setError(loadError);
  }, [loadError]);

  // Sync local notebooks with server prop if they are loaded from server
  React.useEffect(() => {
    if (notebooks && notebooks.length > 0) {
      setLocalNotebooks(
        notebooks.filter((nb) => !deletedIdsRef.current.has(nb.id))
      );
    }
  }, [notebooks]);

  // Fetch notebooks list client-side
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

  // Fetch notebooks on mount/initial load if notebooks list is empty
  React.useEffect(() => {
    if (notebooks.length === 0 && !loadError) {
      fetchNotebooks(localNotebooks.length === 0);
    }
  }, [notebooks.length, loadError, fetchNotebooks]);

  const handleNotebookCreated = React.useCallback((notebook: OneNoteNotebookSummary) => {
    setLocalNotebooks((prev) =>
      prev.some((nb) => nb.id === notebook.id)
        ? prev
        : [...prev, notebook].sort((a, b) => a.displayName.localeCompare(b.displayName))
    );
    // router.refresh() in the action hook re-hydrates the server prop;
    // no additional client-side fetch is needed.
  }, []);

  const handleNotebookRenamed = React.useCallback((updated: OneNoteNotebookSummary) => {
    setLocalNotebooks((prev) =>
      prev
        .map((nb) => (nb.id === updated.id ? updated : nb))
        .sort((a, b) => a.displayName.localeCompare(b.displayName))
    );
    // router.refresh() in the action hook re-hydrates the server prop;
    // no additional client-side fetch is needed.
  }, []);

  const handleNotebookDeleted = React.useCallback((notebookId: string) => {
    deletedIdsRef.current.add(notebookId);
    setLocalNotebooks((prev) => prev.filter((nb) => nb.id !== notebookId));
    // Deletion uses only optimistic removal — no router.refresh() or extra
    // fetch, because the Graph API cache still returns the deleted notebook
    // for several minutes and would cause it to briefly reappear.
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
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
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

        <Button
          className="gap-2 self-start shadow-sm sm:self-auto"
          onClick={() => notebookActions.create.setIsOpen(true)}
        >
          <Plus className="h-4 w-4" />
          <span>Create New Notebook</span>
        </Button>
      </div>

      {error ? (
        <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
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

      <Dialog
        open={notebookActions.create.isOpen}
        onOpenChange={notebookActions.create.setIsOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create OneNote notebook</DialogTitle>
            <DialogDescription>
              Create a new notebook in your connected OneNote workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <label
              htmlFor="notebook-name"
              className="text-sm font-medium text-foreground"
            >
              Notebook name
            </label>
            <Input
              id="notebook-name"
              value={notebookActions.create.notebookName}
              onChange={(event) =>
                notebookActions.create.setNotebookName(event.target.value)
              }
              placeholder="Example: Product Notes"
              maxLength={128}
              autoFocus
            />
            <p className="text-xs leading-5 text-muted-foreground">
              Keep names unique. Reserved characters are blocked by validation
              before submit.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => notebookActions.create.setIsOpen(false)}
              disabled={notebookActions.create.isCreating}
            >
              Cancel
            </Button>
            <Button
              onClick={notebookActions.create.handleCreateNotebook}
              disabled={
                !notebookActions.create.notebookName.trim() ||
                notebookActions.create.isCreating
              }
            >
              {notebookActions.create.isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Notebook
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(notebookActions.rename.notebook)}
        onOpenChange={(open) => {
          if (!open) {
            notebookActions.rename.closeDialog();
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rename notebook</DialogTitle>
            <DialogDescription>
              Enter a new name for this notebook. This change will sync to OneNote Web.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <label
              htmlFor="rename-notebook-name"
              className="text-sm font-medium text-foreground"
            >
              New notebook name
            </label>
            <Input
              id="rename-notebook-name"
              value={notebookActions.rename.value}
              onChange={(event) =>
                notebookActions.rename.setValue(event.target.value)
              }
              placeholder="Example: Product Notes"
              maxLength={128}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={notebookActions.rename.closeDialog}
              disabled={notebookActions.rename.isRenaming}
            >
              Cancel
            </Button>
            <Button
              onClick={notebookActions.rename.handleRenameNotebook}
              disabled={
                !notebookActions.rename.notebook ||
                !notebookActions.rename.value.trim() ||
                notebookActions.rename.value.trim() ===
                  notebookActions.rename.notebook.displayName ||
                notebookActions.rename.isRenaming
              }
            >
              {notebookActions.rename.isRenaming ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Renaming...
                </>
              ) : (
                "OK"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(notebookActions.remove.notebook)}
        onOpenChange={(open) => {
          if (!open) {
            notebookActions.remove.setNotebook(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete notebook</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{notebookActions.remove.notebook?.displayName ?? "this notebook"}&rdquo; will be
              moved to your <strong>OneDrive Recycle Bin</strong>. You can restore it from there
              if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {notebookActions.remove.notebook?.webUrl ? (
              <Button asChild variant="outline" disabled={notebookActions.remove.isDeleting}>
                <a
                  href="https://onedrive.live.com"
                  target="_blank"
                  rel="noreferrer"
                  title="Open OneDrive to delete manually if automatic deletion fails"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  Open OneDrive
                </a>
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => notebookActions.remove.setNotebook(null)}
              disabled={notebookActions.remove.isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={notebookActions.remove.handleDeleteNotebook}
              disabled={
                !notebookActions.remove.notebook ||
                notebookActions.remove.isDeleting
              }
            >
              {notebookActions.remove.isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Move to Recycle Bin"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NotebookCard({
  notebook,
  onRename,
  onDelete,
}: {
  notebook: OneNoteNotebookSummary;
  onRename: (notebook: OneNoteNotebookSummary) => void;
  onDelete: (notebook: OneNoteNotebookSummary) => void;
}) {
  const sectionSummary =
    notebook.sectionCount === null
      ? formatRelativeTime(notebook.lastModifiedDateTime, undefined, "Recently created")
      : `${notebook.sectionCount} sections - ${formatRelativeTime(
          notebook.lastModifiedDateTime,
          undefined,
          "Recently created"
        )}`;

  return (
    <Card className="group border-none p-5 shadow-sm ring-1 ring-border/50 transition-all hover:-translate-y-0.5 hover:ring-primary/30 hover:shadow-md">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm transition-transform group-hover:scale-110">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            {notebook.isDefault ? (
              <Badge className="bg-amber-600 text-white hover:bg-amber-600">
                Default
              </Badge>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground"
                  aria-label={`Notebook actions for ${notebook.displayName}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem className="gap-2" onClick={() => onRename(notebook)}>
                  <Edit3 className="h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-2 text-destructive focus:text-destructive"
                  onClick={() => onDelete(notebook)}
                  disabled={notebook.isDefault}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="line-clamp-2 font-bold tracking-tight">
            {notebook.displayName}
          </h3>
          <p className="text-xs text-muted-foreground">{sectionSummary}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {notebook.isShared ? (
            <Badge variant="outline" className="gap-1">
              <Share2 className="h-3 w-3" />
              Shared
            </Badge>
          ) : null}
          {notebook.isDefault ? (
            <Badge variant="outline" className="gap-1">
              <Star className="h-3 w-3" />
              Primary
            </Badge>
          ) : null}
        </div>

        <div className="pt-2">
          <Button variant="outline" className="w-full justify-between" asChild>
            <Link href={buildNotebookDetailHref(notebook.id)}>
              <span>Open Notebook</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function EmptyNotebookState({ onCreate }: { onCreate: () => void }) {
  return (
    <Card className="border border-dashed border-border bg-muted/20 p-10 shadow-none">
      <div className="flex flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground">
          <BookOpen className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-semibold text-foreground">No notebooks found</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            Create your first OneNote notebook here, and it will appear in this
            workspace grid.
          </p>
        </div>
        <Button onClick={onCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Notebook
        </Button>
      </div>
    </Card>
  );
}
