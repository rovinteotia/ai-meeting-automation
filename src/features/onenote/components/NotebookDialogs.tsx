"use client";

import { ArrowUpRight, Loader2, Plus } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/ui";
import type { UseNotebookWorkspaceActionsReturn } from "@/features/onenote/hooks/useNotebookWorkspaceActions";

interface NotebookDialogsProps {
  notebookActions: UseNotebookWorkspaceActionsReturn;
}

export function NotebookDialogs({ notebookActions }: NotebookDialogsProps) {
  return (
    <>
      {/* Create Dialog */}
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

      {/* Rename Dialog */}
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

      {/* Delete Alert Dialog */}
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
    </>
  );
}
