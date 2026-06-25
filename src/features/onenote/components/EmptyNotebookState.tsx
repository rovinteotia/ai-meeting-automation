"use client";

import { BookOpen, Plus } from "lucide-react";
import { Button, Card } from "@/components/ui";

interface EmptyNotebookStateProps {
  onCreate: () => void;
}

export function EmptyNotebookState({ onCreate }: EmptyNotebookStateProps) {
  return (
    <Card className="border border-dashed border-border bg-muted/20 p-10 shadow-none">
      <div className="flex flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground">
          <BookOpen className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-semibold text-foreground">No notebooks found</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            Create your first OneNote notebook here, and it will appear in this
            workspace grid.
          </p>
        </div>
        <Button onClick={onCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Notebook
        </Button>
      </div>
    </Card>
  );
}
