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

interface CreateSectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string) => void;
  isCreating: boolean;
}

export function CreateSectionDialog({ open, onOpenChange, onCreate, isCreating }: CreateSectionDialogProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleCreate = () => {
    const name = inputRef.current?.value.trim();
    if (!name || isCreating) return;
    if (inputRef.current) inputRef.current.value = "";
    onCreate(name);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create section</DialogTitle>
          <DialogDescription>
            Add a new section inside this notebook.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 py-2">
          <label htmlFor="section-name" className="block text-sm font-medium text-foreground">
            Section name
          </label>
          <Input
            ref={inputRef}
            id="section-name"
            placeholder="Example: Sprint Notes"
            maxLength={80}
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isCreating}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={isCreating}>
            {isCreating ? "Creating..." : "Create Section"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
