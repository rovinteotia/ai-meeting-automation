"use client";

import { useState, useTransition } from "react";
import React from "react";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { updateTaskStatusAction } from "@/features/tasks/actions/tasks.action";
import type { Task, TaskStatus } from "@/features/tasks/types";
import { cn } from "@/shared/utils/cn";
import { TaskEditDialog } from "@/features/tasks/components/TaskEditDialog";
import {
  TASK_STATUS_OPTIONS,
  formatDate,
  getDeadlineLabel,
} from "@/features/tasks/lib/task-list-utils";

export function TaskRow({
  task,
  onTaskChange,
}: {
  task: Task;
  onTaskChange: (task: Task) => void;
}) {
  const meetingDate = formatDate(task.meetingDate, "MMM d, yyyy");
  const meetingDateTitle = formatDate(task.meetingDate, "PPPP");
  const deadline = getDeadlineLabel(task);
  const hasDeadline = Boolean(task.deadlineText || task.deadlineIso);

  return (
    <article className="grid gap-4 px-5 py-4 transition-colors hover:bg-muted/20 md:grid-cols-[minmax(250px,1fr)_160px_140px_140px_130px_130px_56px] md:items-center">
      <div className="min-w-0 space-y-1.5">
        <h2 className="text-sm font-semibold leading-6 text-foreground md:text-base">
          {task.task}
        </h2>
        <div className="flex flex-col gap-1">
          <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">
            {task.notes || "No additional notes"}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
          Meeting
        </span>
        <Badge
          variant="secondary"
          className="h-auto max-w-full justify-center whitespace-normal break-words text-center bg-secondary/50 px-2 py-1 font-semibold uppercase text-white"
          title={task.meetingSubject}
        >
          <span>{task.meetingSubject}</span>
        </Badge>
      </div>

      <MetaCell label="Owner">
        <span className="truncate block max-w-full" title={task.owner ?? "Unassigned"}>
          {task.owner ?? "Unassigned"}
        </span>
      </MetaCell>

      <MetaCell label="Status">
        <TaskStatusSelect task={task} onTaskChange={onTaskChange} />
      </MetaCell>

      <MetaCell label="Meeting date">
        {meetingDate ? (
          <span className="inline-flex items-center gap-1.5" title={meetingDateTitle ?? undefined}>
            <Calendar className="h-3.5 w-3.5 text-muted-foreground/70" />
            {meetingDate}
          </span>
        ) : (
          <span className="text-muted-foreground/70">Unknown</span>
        )}
      </MetaCell>

      <MetaCell label="Deadline">
        <span
          className={
            hasDeadline
              ? "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700"
              : "inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-2.5 py-1 text-xs font-medium text-muted-foreground"
          }
        >
          <Calendar className="h-3.5 w-3.5" />
          {deadline}
        </span>
      </MetaCell>

      <div className="flex justify-end">
        <TaskEditDialog task={task} onTaskChange={onTaskChange} />
      </div>
    </article>
  );
}

function TaskStatusSelect({
  task,
  onTaskChange,
}: {
  task: Task;
  onTaskChange: (task: Task) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function updateStatus(status: TaskStatus) {
    setError(null);
    startTransition(async () => {
      const result = await updateTaskStatusAction({ id: task.id, status });
      if (result.success) {
        onTaskChange(result.task);
        return;
      }
      setError(result.error);
    });
  }

  return (
    <div className="space-y-1">
      <Select value={task.status} onValueChange={(value) => updateStatus(value as TaskStatus)}>
        <SelectTrigger size="sm" className={cn("w-[140px]", isPending && "opacity-70")} disabled={isPending}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TASK_STATUS_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="inline-flex items-center gap-2">
                {option.icon}
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

function MetaCell({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="text-sm text-foreground">
      <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
        {label}
      </span>
      {children}
    </div>
  );
}
