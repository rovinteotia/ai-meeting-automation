"use client";

import { useMemo, useState, useTransition } from "react";
import React from "react";
import { Badge } from "@/components/ui/badge";
import { Calendar, ListTodo } from "lucide-react";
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
  getStatusCounts,
  formatDate,
  getDeadlineLabel,
} from "@/features/tasks/lib/task-list-utils";

interface TaskListProps {
  initialTasks: Task[];
}

export function TaskList({ initialTasks }: TaskListProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const counts = useMemo(() => getStatusCounts(tasks), [tasks]);

  function replaceTask(updatedTask: Task) {
    setTasks((current) =>
      current.map((task) => (task.id === updatedTask.id ? updatedTask : task))
    );
  }

  return (
    <div className="space-y-6">
      {tasks.length > 0 ? (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            {TASK_STATUS_OPTIONS.map((option) => (
              <div
                key={option.value}
                className="rounded-lg border border-border bg-background px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-muted-foreground">{option.label}</span>
                  {option.icon}
                </div>
                <p className="mt-2 text-2xl font-semibold text-foreground">
                  {counts[option.value]}
                </p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="hidden grid-cols-[minmax(250px,1fr)_160px_140px_140px_130px_130px_56px] gap-4 border-b border-border bg-muted/30 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
              <span>Task</span>
              <span>Meeting</span>
              <span>Owner</span>
              <span>Status</span>
              <span>Meeting date</span>
              <span>Deadline</span>
              <span className="sr-only">Actions</span>
            </div>
            <div className="divide-y divide-border">
              {tasks.map((task) => (
                <TaskRow key={task.id} task={task} onTaskChange={replaceTask} />
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-muted/10">
          <EmptyState />
        </div>
      )}
    </div>
  );
}

function TaskRow({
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
        {task.notes && (
          <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">
            {task.notes}
          </p>
        )}
      </div>

      <div className="min-w-0">
        <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
          Meeting
        </span>
        <Badge
          variant="secondary"
          className="max-w-full justify-start truncate bg-secondary/50 px-2 font-semibold uppercase"
          title={task.meetingSubject}
        >
          <span className="truncate">{task.meetingSubject}</span>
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

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="rounded-full bg-muted/30 p-3">
        <ListTodo className="h-6 w-6 text-muted-foreground/50" />
      </div>
      <div>
        <p className="text-lg font-medium text-muted-foreground">No tasks identified yet.</p>
        <p className="mt-1 text-sm text-muted-foreground/60">
          Tasks will appear here once they are identified in your meetings.
        </p>
      </div>
    </div>
  );
}
