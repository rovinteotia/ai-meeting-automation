"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  createOneNoteNotebookAction,
  deleteOneNoteNotebookAction,
  updateOneNoteNotebookAction,
} from "@/features/onenote/actions/onenote.action";
import type { OneNoteNotebookSummary } from "@/features/onenote/types";

interface UseNotebookWorkspaceActionsOptions {
  /** Called immediately after a notebook is successfully created (optimistic). */
  onNotebookCreated?: (notebook: OneNoteNotebookSummary) => void;
  /** Called immediately after a notebook is successfully renamed (optimistic). */
  onNotebookRenamed?: (notebook: OneNoteNotebookSummary) => void;
  /** Called immediately after a notebook is successfully deleted (optimistic). */
  onNotebookDeleted?: (notebookId: string) => void;
}

export type UseNotebookWorkspaceActionsReturn = ReturnType<typeof useNotebookWorkspaceActions>;

export function useNotebookWorkspaceActions(options: UseNotebookWorkspaceActionsOptions = {}) {
  const { onNotebookCreated, onNotebookRenamed, onNotebookDeleted } = options;
  const router = useRouter();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [notebookName, setNotebookName] = React.useState("");
  const [renameNotebook, setRenameNotebook] =
    React.useState<OneNoteNotebookSummary | null>(null);
  const [deleteNotebook, setDeleteNotebook] =
    React.useState<OneNoteNotebookSummary | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [isCreating, startCreating] = React.useTransition();
  const [isRenaming, startRenaming] = React.useTransition();
  const [isDeleting, startDeleting] = React.useTransition();

  const openRenameDialog = React.useCallback((notebook: OneNoteNotebookSummary) => {
    setRenameNotebook(notebook);
    setRenameValue(notebook.displayName);
  }, []);

  const closeRenameDialog = React.useCallback(() => {
    setRenameNotebook(null);
    setRenameValue("");
  }, []);

  const handleCreateNotebook = React.useCallback(() => {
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
      setIsCreateDialogOpen(false);

      // Optimistic: add the new notebook to the list immediately.
      if (result.notebook) {
        onNotebookCreated?.(result.notebook);
      }

      // Background sync — Graph API will confirm the new state.
      router.refresh();
    });
  }, [isCreating, notebookName, onNotebookCreated, router]);

  const handleRenameNotebook = React.useCallback(() => {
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
      closeRenameDialog();

      // Optimistic: apply the rename to the list immediately.
      if (result.notebook) {
        onNotebookRenamed?.(result.notebook);
      }

      // Background sync.
      router.refresh();
    });
  }, [closeRenameDialog, isRenaming, onNotebookRenamed, renameNotebook, renameValue, router]);

  const handleDeleteNotebook = React.useCallback(() => {
    if (!deleteNotebook || isDeleting) {
      return;
    }

    startDeleting(async () => {
      const result = await deleteOneNoteNotebookAction({
        notebookId: deleteNotebook.id,
        displayName: deleteNotebook.displayName,
      });

      if (!result.success) {
        if (result.errorCode === "not_found_in_drive") {
          // The notebook could not be located in OneDrive.
          // Show a specific message guiding the user to delete manually.
          toast.error(
            result.error ??
              `“${deleteNotebook.displayName}” could not be found in OneDrive. Please open OneDrive and delete it from there.`,
            { duration: 8000 }
          );
        } else {
          toast.error(result.error ?? "Failed to delete the OneNote notebook.");
        }
        return;
      }

      toast.success(`Notebook “${deleteNotebook.displayName}” moved to OneDrive Recycle Bin.`);

      // Optimistic removal — this IS the final state for this session.
      // We intentionally do NOT call router.refresh() here because:
      //   1. The deletion succeeded — no server confirmation is needed.
      //   2. The OneNote Graph API caches notebooks and still returns the deleted
      //      one for several minutes. refresh() would bring stale data back,
      //      causing the notebook to reappear in the list.
      // The notebook will stop appearing on the next natural page load once
      // the Graph API cache has expired.
      onNotebookDeleted?.(deleteNotebook.id);
      setDeleteNotebook(null);
    });
  }, [deleteNotebook, isDeleting, onNotebookDeleted]);

  return {
    create: {
      isOpen: isCreateDialogOpen,
      setIsOpen: setIsCreateDialogOpen,
      notebookName,
      setNotebookName,
      isCreating,
      handleCreateNotebook,
    },
    rename: {
      notebook: renameNotebook,
      value: renameValue,
      setValue: setRenameValue,
      isRenaming,
      openDialog: openRenameDialog,
      closeDialog: closeRenameDialog,
      handleRenameNotebook,
    },
    remove: {
      notebook: deleteNotebook,
      setNotebook: setDeleteNotebook,
      isDeleting,
      handleDeleteNotebook,
    },
  };
}
