import { ListTodo } from "lucide-react";

import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";
import { TaskList } from "../components/TaskList";
import { getTasks } from "../server/tasks.service";
import { SyncTasksButton } from "../components/SyncTasksButton";

export default async function TasksPage() {
  return withDashboardSession(async (session) => {
    const allTasks = await getTasks();
    const normalizedUserName = (session.user?.name ?? "").toLowerCase();
    const userTasks = allTasks.filter(
      (task) => task.owner?.toLowerCase() === normalizedUserName,
    );

    return (
      <div className="flex flex-col gap-8 pb-10">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <ListTodo className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground">
              My Tasks
            </h1>
          </div>
          <p className="ml-11 max-w-2xl text-lg text-muted-foreground">
            Action items assigned to you from recent meetings.
          </p>
        </div>

        <div className="flex items-center justify-end -mt-4">
          <SyncTasksButton />
        </div>

        <div className="mt-2">
          {userTasks.length > 0 ? (
            <TaskList initialTasks={userTasks} />
          ) : (
            <InitialEmptyState hasNoTasks={allTasks.length === 0} />
          )}
        </div>
      </div>
    );
  });
}

function InitialEmptyState({ hasNoTasks }: { hasNoTasks: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 py-24">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-border/50 bg-background shadow-sm">
          <ListTodo className="h-12 w-12 text-muted-foreground/30" />
        </div>
        <h3 className="text-2xl font-semibold text-foreground">
          {hasNoTasks ? "No tasks identified yet" : "No tasks assigned to you"}
        </h3>
        <p className="mt-2 max-w-sm text-muted-foreground">
          {hasNoTasks
            ? "We couldn't find any action items from your recent meetings. Once a meeting transcript is processed, tasks will appear here."
            : "Great job! You don't have any pending action items assigned to your name at the moment."}
        </p>
      </div>
    </div>
  );
}
