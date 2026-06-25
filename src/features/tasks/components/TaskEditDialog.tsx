"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { Edit2 } from "lucide-react";
import { updateTaskAction } from "@/features/tasks/actions/tasks.action";
import type { Task, TaskStatus } from "@/features/tasks/types";
import { TASK_STATUS_OPTIONS, createTaskDraft } from "@/features/tasks/lib/task-list-utils";

interface TaskEditDialogProps {
  task: Task;
  onTaskChange: (task: Task) => void;
}

export function TaskEditDialog({ task, onTaskChange }: TaskEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => createTaskDraft(task));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetDraft(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setDraft(createTaskDraft(task));
      setError(null);
    }
  }

  function saveTask() {
    setError(null);
    startTransition(async () => {
      const result = await updateTaskAction({ id: task.id, ...draft });

      if (result.success) {
        onTaskChange(result.task);
        setOpen(false);
        return;
      }

      setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={resetDraft}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${task.task}`}>
          <Edit2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
          <DialogDescription>
            Update the extracted action item without changing the source meeting insight.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Task
            <textarea
              value={draft.task}
              onChange={(event) => setDraft((current) => ({ ...current, task: event.target.value }))}
              className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">
              Owner
              <Input
                value={draft.owner ?? ""}
                onChange={(event) => setDraft((current) => ({ ...current, owner: event.target.value }))}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Status
              <Select
                value={draft.status}
                onValueChange={(value) =>
                  setDraft((current) => ({ ...current, status: value as TaskStatus }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">
              Deadline text
              <Input
                value={draft.deadlineText ?? ""}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, deadlineText: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Deadline ISO
              <Input
                value={draft.deadlineIso ?? ""}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, deadlineIso: event.target.value }))
                }
              />
            </label>
          </div>

          <label className="grid gap-1.5 text-sm font-medium">
            Notes
            <textarea
              value={draft.notes ?? ""}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
              className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={saveTask} disabled={isPending}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
