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

export function useNotebookWorkspaceActions() {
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
      router.refresh();
    });
  }, [isCreating, notebookName, router]);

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
      router.refresh();
    });
  }, [closeRenameDialog, isRenaming, renameNotebook, renameValue, router]);

  const handleDeleteNotebook = React.useCallback(() => {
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
  }, [deleteNotebook, isDeleting, router]);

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
