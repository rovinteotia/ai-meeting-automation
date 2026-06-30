"use client";

import { Loader2 } from "lucide-react";
import {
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

interface RenameNotebookDialogProps {
  notebookActions: UseNotebookWorkspaceActionsReturn;
}

export function RenameNotebookDialog({ notebookActions }: RenameNotebookDialogProps) {
  return (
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
  );
}
