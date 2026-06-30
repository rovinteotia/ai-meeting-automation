"use client";

import { useMemo, useState } from "react";
import { ListTodo } from "lucide-react";
import type { Task } from "@/features/tasks/types";
import {
  TASK_STATUS_OPTIONS,
  getStatusCounts,
} from "@/features/tasks/lib/task-list-utils";
import { TaskRow } from "@/features/tasks/components/TaskRow";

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
