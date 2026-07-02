import { ListTodo, AlertTriangle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";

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
    <div className="flex flex-col gap-8 pb-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">
          Tasks & Risk Items
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Review and manage meeting action items and risk items assigned to you.
        </p>
      </div>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="tasks" className="flex gap-2">
            <ListTodo className="h-4 w-4" />
            Tasks
          </TabsTrigger>
          <TabsTrigger value="risks" className="flex gap-2">
            <AlertTriangle className="h-4 w-4" />
            Risk Items
          </TabsTrigger>
        </TabsList>
        <TabsContent value="tasks" className="mt-0 outline-none">
          {userTasks.length > 0 ? (
            <TaskList initialTasks={userTasks} />
          ) : (
            <InitialEmptyState type="tasks" />
          )}
        </TabsContent>
        <TabsContent value="risks" className="mt-0 outline-none">
          {userRiskItems.length > 0 ? (
            <RiskItemsList initialRiskItems={userRiskItems} />
          ) : (
            <InitialEmptyState type="risks" />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InitialEmptyState({ type }: { type: "tasks" | "risks" }) {
  const isTasks = type === "tasks";
  const Icon = isTasks ? ListTodo : AlertTriangle;
  return (
    <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/20 py-24">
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
