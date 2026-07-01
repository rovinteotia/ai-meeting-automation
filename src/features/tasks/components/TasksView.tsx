import { ListTodo, AlertTriangle } from "lucide-react";

import { TaskList } from "@/features/tasks/components/TaskList";
import { RiskItemsList } from "@/features/risk-items/components/RiskItemsList";
import type { Task } from "@/features/tasks/types";
import type { RiskItem } from "@/features/risk-items/types";

interface TasksViewProps {
  userTasks: Task[];
  userRiskItems: RiskItem[];
}

export function TasksView({ userTasks, userRiskItems }: TasksViewProps) {
  return (
    <div className="flex flex-col gap-12 pb-10">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <ListTodo className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground">
              All Tasks
            </h1>
          </div>
          <p className="ml-11 max-w-2xl text-lg text-muted-foreground">
            Action items across all meetings.
          </p>
        </div>

        <div className="mt-2">
          {userTasks.length > 0 ? (
            <TaskList initialTasks={userTasks} />
          ) : (
            <InitialEmptyState type="tasks" />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-destructive/10 p-2">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground">
              Risk Items
            </h1>
          </div>
          <p className="ml-11 max-w-2xl text-lg text-muted-foreground">
            Potential risks and blockers identified from meetings.
          </p>
        </div>

        <div className="mt-2">
          {userRiskItems.length > 0 ? (
            <RiskItemsList initialRiskItems={userRiskItems} />
          ) : (
            <InitialEmptyState type="risks" />
          )}
        </div>
      </div>
    </div>
  );
}

function InitialEmptyState({ type }: { type: "tasks" | "risks" }) {
  const isTasks = type === "tasks";
  const Icon = isTasks ? ListTodo : AlertTriangle;
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 py-24">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-border/50 bg-background shadow-sm">
          <Icon className="h-12 w-12 text-muted-foreground/30" />
        </div>
        <h3 className="text-2xl font-semibold text-foreground">
          {isTasks ? "No tasks found" : "No risk items found"}
        </h3>
        <p className="mt-2 max-w-sm text-muted-foreground">
          {isTasks 
            ? "There are no pending action items at the moment."
            : "There are no active risk items at the moment."}
        </p>
      </div>
    </div>
  );
}
