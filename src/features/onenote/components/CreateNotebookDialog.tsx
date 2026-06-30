"use client";

import { Loader2, Plus } from "lucide-react";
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

interface CreateNotebookDialogProps {
  notebookActions: UseNotebookWorkspaceActionsReturn;
}

export function CreateNotebookDialog({ notebookActions }: CreateNotebookDialogProps) {
  return (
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
  );
}
