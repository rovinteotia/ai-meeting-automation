"use client";

import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, User, Search, ListTodo } from "lucide-react";
import { format } from "date-fns";
import type { Task } from "../server/tasks.service";

interface TaskListProps {
  initialTasks: Task[];
}

/**
 * Main TaskList component that handles filtering and rendering of tasks.
 */
export function TaskList({ initialTasks }: TaskListProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Memoize filtered tasks to avoid re-calculating on every render unless searchQuery or tasks change
  const filteredTasks = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return initialTasks;

    return initialTasks.filter((task) =>
      task.task.toLowerCase().includes(query) ||
      task.meetingSubject.toLowerCase().includes(query) ||
      (task.owner?.toLowerCase().includes(query) ?? false)
    );
  }, [initialTasks, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Search Bar Container */}
      <div className="relative group max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <input
          type="text"
          placeholder="Filter by task, meeting, or owner..."
          className="w-full pl-10 pr-4 py-2 bg-muted/30 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search tasks"
        />
      </div>

      {/* Tasks List */}
      <div className="flex flex-col gap-4">
        {filteredTasks.length > 0 ? (
          filteredTasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))
        ) : (
          <EmptyState isSearch={!!searchQuery} />
        )}
      </div>
    </div>
  );
}

/**
 * Individual Task Card Component (List Style)
 */
function TaskCard({ task }: { task: Task }) {
  return (
    <Card className="group border-border/50 hover:border-primary/20 transition-all hover:shadow-md bg-card/50 backdrop-blur-sm overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between p-6 gap-6">
        <div className="flex-1 space-y-3">
          {/* Metadata: Meeting Subject & Date */}
          <div className="flex flex-wrap items-center gap-3">
            <Badge 
              variant="secondary" 
              className="text-[10px] uppercase tracking-wider font-bold bg-secondary/40 hover:bg-secondary/60 transition-colors py-0 h-5"
            >
              {task.meetingSubject}
            </Badge>
            {task.meetingDate && (
              <span className="flex items-center text-xs text-muted-foreground" title={format(new Date(task.meetingDate), "PPPP")}>
                <Calendar className="h-3.5 w-3.5 mr-1.5 opacity-60" />
                {format(new Date(task.meetingDate), "MMM d, yyyy")}
              </span>
            )}
          </div>
          
          <CardTitle className="text-xl font-semibold leading-tight group-hover:text-primary transition-colors">
            {task.task}
          </CardTitle>

          {task.notes && (
            <p className="text-sm text-muted-foreground/80 italic border-l-2 border-muted/30 pl-3 py-1">
              "{task.notes}"
            </p>
          )}
        </div>

        {/* Deadline Status Section */}
        <div className="flex flex-col items-end shrink-0">
          <div className={`flex items-center text-xs font-semibold px-3 py-1.5 rounded-full border ${
            (task.deadlineText || task.deadlineIso) 
              ? "text-orange-600/80 bg-orange-50 border-orange-100" 
              : "text-muted-foreground/60 bg-muted/30 border-muted/20"
          }`}>
            <Calendar className="h-3.5 w-3.5 mr-2" />
            <span className="uppercase tracking-tight mr-1 opacity-60">Deadline:</span>
            {task.deadlineText || (task.deadlineIso ? format(new Date(task.deadlineIso), "MMM d") : "None identified")}
          </div>
        </div>
      </div>
    </Card>
  );
}




/**
 * Empty State for when no tasks are found or search results are empty.
 */
function EmptyState({ isSearch }: { isSearch: boolean }) {
  return (
    <div className="col-span-full py-16 text-center bg-muted/10 rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-3">
      <div className="p-3 bg-muted/30 rounded-full">
        <ListTodo className="h-6 w-6 text-muted-foreground/50" />
      </div>
      <div>
        <p className="text-lg font-medium text-muted-foreground">
          {isSearch ? "No tasks match your search." : "No tasks identified yet."}
        </p>
        <p className="text-sm text-muted-foreground/60 mt-1">
          {isSearch ? "Try adjusting your filters or search terms." : "Tasks will appear here once they are identified in your meetings."}
        </p>
      </div>
    </div>
  );
}


