import React from "react";
import { getTasks } from "../server/tasks.service";
import { TaskList } from "../components/TaskList";
import { ListTodo } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

import { withDashboardSession } from "@/features/auth/server/with-dashboard-session";

/**
 * TasksPage is the main entry point for the tasks feature.
 * It fetches tasks server-side and renders the TaskList component.
 */
export default async function TasksPage() {
  return withDashboardSession(async (session) => {
    // Fetch tasks directly on the server
    const allTasks = await getTasks();
    
    // Filter tasks assigned to the logged-in user
    const userName = session.user?.name ?? "";
    const userTasks = allTasks.filter(task => 
      task.owner?.toLowerCase() === userName.toLowerCase()
    );

    return (
      <div className="flex flex-col gap-8 p-8 max-w-5xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <ListTodo className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground">My Tasks</h1>
          </div>
          <p className="text-muted-foreground text-lg ml-11 max-w-2xl">
            Action items assigned to you from recent meetings.
          </p>
        </div>

        {/* Main Content Area */}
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


/**
 * Initial empty state shown when the database has zero tasks or user has none assigned.
 */
function InitialEmptyState({ hasNoTasks }: { hasNoTasks: boolean }) {
  return (
    <Card className="border-dashed py-24 bg-muted/20">
      <CardContent className="flex flex-col items-center justify-center text-center">
        <div className="h-24 w-24 rounded-full bg-background flex items-center justify-center mb-6 shadow-sm border border-border/50">
          <ListTodo className="h-12 w-12 text-muted-foreground/30" />
        </div>
        <h3 className="text-2xl font-semibold text-foreground">
          {hasNoTasks ? "No tasks identified yet" : "No tasks assigned to you"}
        </h3>
        <p className="text-muted-foreground mt-2 max-w-sm">
          {hasNoTasks 
            ? "We couldn't find any action items from your recent meetings. Once a meeting transcript is processed, tasks will appear here."
            : "Great job! You don't have any pending action items assigned to your name at the moment."}
        </p>
      </CardContent>
    </Card>
  );
}





