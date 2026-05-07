import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckSquare } from "lucide-react";

export default function TasksPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
      </div>
      
      <Card className="border-dashed">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardTitle>Coming Soon</CardTitle>
            <CardDescription>
              Task management features will be implemented here.
            </CardDescription>
          </div>
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <CheckSquare className="h-6 w-6 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex h-[400px] flex-col items-center justify-center text-center">
            <CheckSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold text-muted-foreground">No tasks yet</h3>
            <p className="text-sm text-muted-foreground mt-2 max-w-sm">
              We are currently building the tasks interface. Check back later!
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
