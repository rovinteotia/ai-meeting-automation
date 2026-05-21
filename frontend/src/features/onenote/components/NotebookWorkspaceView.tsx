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
import { useRouter } from "next/navigation";
import { toast } from "sonner";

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
} from "@/components/ui";
import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";
import {
  createOneNoteNotebookAction,
  deleteOneNoteNotebookAction,
  updateOneNoteNotebookAction,
} from "@/features/onenote/actions/onenote.action";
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
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [notebookName, setNotebookName] = React.useState("");
  const [renameNotebook, setRenameNotebook] =
    React.useState<OneNoteNotebookSummary | null>(null);
  const [deleteNotebook, setDeleteNotebook] =
    React.useState<OneNoteNotebookSummary | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [isCreating, startCreating] = React.useTransition();
  const [isRenaming, startRenaming] = React.useTransition();
  const [isDeleting, startDeleting] = React.useTransition();

  const handleCreateNotebook = () => {
    if (!notebookName.trim() || isCreating) {
      return;
    }

    startCreating(async () => {
      const result = await createOneNoteNotebookAction({
        displayName: notebookName,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create notebook.");
        return;
      }

      toast.success(
        `Notebook "${result.notebook?.displayName ?? notebookName}" created.`
      );
      setNotebookName("");
      setIsDialogOpen(false);
      router.refresh();
    });
  };

  const handleRenameNotebook = () => {
    if (!renameNotebook || !renameValue.trim() || isRenaming) {
      return;
    }

    startRenaming(async () => {
      const result = await updateOneNoteNotebookAction({
        notebookId: renameNotebook.id,
        displayName: renameValue.trim(),
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to rename notebook.");
        return;
      }

      toast.success(
        `Notebook renamed to "${result.notebook?.displayName ?? renameValue.trim()}".`
      );
      setRenameNotebook(null);
      setRenameValue("");
      router.refresh();
    });
  };

  const handleDeleteNotebook = () => {
    if (!deleteNotebook || isDeleting) {
      return;
    }

    startDeleting(async () => {
      const result = await deleteOneNoteNotebookAction({
        notebookId: deleteNotebook.id,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to delete notebook.");
        return;
      }

      toast.success(`Notebook "${deleteNotebook.displayName}" deleted.`);
      setDeleteNotebook(null);
      router.refresh();
    });
  };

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
          onClick={() => setIsDialogOpen(true)}
        >
          <Plus className="h-4 w-4" />
          <span>Create New Notebook</span>
        </Button>
      </div>

      {loadError ? (
        <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
          {loadError}
        </Card>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">My Notebooks</h2>
          <Badge variant="outline">{notebooks.length} total</Badge>
        </div>

        {notebooks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {notebooks.map((notebook) => (
              <NotebookCard
                key={notebook.id}
                notebook={notebook}
                onRename={(selectedNotebook) => {
                  setRenameNotebook(selectedNotebook);
                  setRenameValue(selectedNotebook.displayName);
                }}
                onDelete={(selectedNotebook) => setDeleteNotebook(selectedNotebook)}
              />
            ))}
          </div>
        ) : (
          <EmptyNotebookState onCreate={() => setIsDialogOpen(true)} />
        )}
      </section>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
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
              value={notebookName}
              onChange={(event) => setNotebookName(event.target.value)}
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
              onClick={() => setIsDialogOpen(false)}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateNotebook}
              disabled={!notebookName.trim() || isCreating}
            >
              {isCreating ? (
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
        open={Boolean(renameNotebook)}
        onOpenChange={(open) => {
          if (!open) {
            setRenameNotebook(null);
            setRenameValue("");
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
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              placeholder="Example: Product Notes"
              maxLength={128}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRenameNotebook(null);
                setRenameValue("");
              }}
              disabled={isRenaming}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRenameNotebook}
              disabled={
                !renameNotebook ||
                !renameValue.trim() ||
                renameValue.trim() === renameNotebook.displayName ||
                isRenaming
              }
            >
              {isRenaming ? (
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
        open={Boolean(deleteNotebook)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteNotebook(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete notebook</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this Notebook
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteNotebook(null)}
              disabled={isDeleting}
            >
              No
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteNotebook}
              disabled={!deleteNotebook || isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Yes"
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
      ? formatRelativeTime(notebook.lastModifiedDateTime)
      : `${notebook.sectionCount} sections - ${formatRelativeTime(
          notebook.lastModifiedDateTime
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

function formatRelativeTime(dateString: string | null): string {
  if (!dateString) {
    return "Recently created";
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
