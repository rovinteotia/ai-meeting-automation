"use client";

import * as React from "react";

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

interface CreatePageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectionName: string;
  isCreating: boolean;
  onCreate: (title: string) => void;
}

export function CreatePageDialog({
  open,
  onOpenChange,
  sectionName,
  isCreating,
  onCreate,
}: CreatePageDialogProps) {
  const [title, setTitle] = React.useState("");
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setTitle("");
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create page</DialogTitle>
          <DialogDescription>
            Add a new page inside {sectionName}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 py-2">
          <label htmlFor="page-title" className="block text-sm font-medium text-foreground">
            Page title
          </label>
          <Input
            id="page-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Example: Standup Notes"
            maxLength={120}
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isCreating}>
            Cancel
          </Button>
          <Button onClick={() => onCreate(title)} disabled={!title.trim() || isCreating}>
            {isCreating ? "Creating..." : "Create Page"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
