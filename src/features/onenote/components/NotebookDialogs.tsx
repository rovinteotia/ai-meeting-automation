"use client";

import type { UseNotebookWorkspaceActionsReturn } from "@/features/onenote/hooks/useNotebookWorkspaceActions";
import { CreateNotebookDialog } from "./CreateNotebookDialog";
import { RenameNotebookDialog } from "./RenameNotebookDialog";
import { DeleteNotebookDialog } from "./DeleteNotebookDialog";

interface NotebookDialogsProps {
  notebookActions: UseNotebookWorkspaceActionsReturn;
}

export function NotebookDialogs({ notebookActions }: NotebookDialogsProps) {
  return (
    <>
      <CreateNotebookDialog notebookActions={notebookActions} />
      <RenameNotebookDialog notebookActions={notebookActions} />
      <DeleteNotebookDialog notebookActions={notebookActions} />
    </>
  );
}
