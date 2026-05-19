"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Calendar, ListTodo } from "lucide-react";
import { format } from "date-fns";
import type { Task } from "@/features/tasks/types/tasks-types";

interface TaskListProps {
  initialTasks: Task[];
}

export function TaskList({ initialTasks }: TaskListProps) {
  return (
    <div className="space-y-6">
      {initialTasks.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="hidden grid-cols-[minmax(280px,1fr)_220px_140px_180px] gap-4 border-b border-border bg-muted/30 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Task</span>
            <span>Meeting</span>
            <span>Meeting date</span>
            <span>Deadline</span>
          </div>
          <div className="divide-y divide-border">
            {initialTasks.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-muted/10">
          <EmptyState />
        </div>
      )}
    </div>
  );
}

function TaskRow({ task }: { task: Task }) {
  const meetingDate = formatDate(task.meetingDate, "MMM d, yyyy");
  const meetingDateTitle = formatDate(task.meetingDate, "PPPP");
  const deadline = getDeadlineLabel(task);
  const hasDeadline = Boolean(task.deadlineText || task.deadlineIso);

  return (
    <article className="grid gap-4 px-5 py-4 transition-colors hover:bg-muted/20 md:grid-cols-[minmax(280px,1fr)_220px_140px_180px] md:items-center">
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

      <MetaCell label="Meeting date">
        {meetingDate ? (
          <span
            className="inline-flex items-center gap-1.5"
            title={meetingDateTitle ?? undefined}
          >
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
    </article>
  );
}

function MetaCell({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="text-sm text-foreground">
      <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
        {label}
      </span>
      {children}
    </div>
  );
}

function getDeadlineLabel(task: Task) {
  if (task.deadlineText) return task.deadlineText;
  if (task.deadlineIso) return formatDate(task.deadlineIso, "MMM d, yyyy") ?? "Invalid date";

  return "None identified";
}

function formatDate(value: string | null | undefined, pattern: string) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return format(date, pattern);
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="rounded-full bg-muted/30 p-3">
        <ListTodo className="h-6 w-6 text-muted-foreground/50" />
      </div>
      <div>
        <p className="text-lg font-medium text-muted-foreground">
          No tasks identified yet.
        </p>
        <p className="mt-1 text-sm text-muted-foreground/60">
          Tasks will appear here once they are identified in your meetings.
        </p>
      </div>
    </div>
  );
}

