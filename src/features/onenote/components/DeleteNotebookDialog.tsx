"use client";

import { ArrowUpRight, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from "@/components/ui";
import type { UseNotebookWorkspaceActionsReturn } from "@/features/onenote/hooks/useNotebookWorkspaceActions";

interface DeleteNotebookDialogProps {
  notebookActions: UseNotebookWorkspaceActionsReturn;
}

export function DeleteNotebookDialog({ notebookActions }: DeleteNotebookDialogProps) {
  return (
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
  );
}
