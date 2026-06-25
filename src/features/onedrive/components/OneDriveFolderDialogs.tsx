"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface RenameFolderDialogProps {
  renameItem: { id: string; name: string } | null;
  newName: string;
  isProcessing: boolean;
  onNewNameChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function RenameFolderDialog({
  renameItem,
  newName,
  isProcessing,
  onNewNameChange,
  onClose,
  onConfirm,
}: RenameFolderDialogProps) {
  return (
    <Dialog open={!!renameItem} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Rename Folder</DialogTitle>
          <DialogDescription>
            Enter a new name for the folder. This will also update the folder name in OneDrive.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Input
            value={newName}
            onChange={(event) => onNewNameChange(event.target.value)}
            placeholder="New folder name"
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isProcessing || !newName.trim() || newName === renameItem?.name}
          >
            {isProcessing ? "Renaming..." : "Rename"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteFolderDialogProps {
  deleteItemId: string | null;
  isProcessing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteFolderDialog({
  deleteItemId,
  isProcessing,
  onClose,
  onConfirm,
}: DeleteFolderDialogProps) {
  return (
    <Dialog open={!!deleteItemId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Folder</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete this folder? This action will remove the folder and
            all its contents from OneDrive and cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isProcessing}>
            {isProcessing ? "Deleting..." : "Delete Permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
