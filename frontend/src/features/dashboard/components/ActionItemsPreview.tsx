import Link from "next/link";
import { CheckCircle2, Square } from "lucide-react";
import { Badge, Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui";
import type { PendingActionItem } from "@/features/dashboard/dashboard.types";
import { cn } from "@/shared/utils/cn";

interface ActionItemsPreviewProps {
  items: PendingActionItem[];
  totalCount: number;
}

const statusLabel = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
};

export function ActionItemsPreview({ items, totalCount }: ActionItemsPreviewProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle>Pending Action Items</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <CheckCircle2 className="h-9 w-9" />
            <p className="text-sm">No pending tasks from recent meetings.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-md border p-3">
                <Square className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.meetingSubject}</p>
                </div>
                <Badge
                  variant={
                    item.status === "overdue"
                      ? "destructive"
                      : item.status === "today"
                        ? "outline"
                        : "secondary"
                  }
                  className={cn(item.status === "today" && "border-warning text-warning")}
                >
                  {statusLabel[item.status]}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <CardFooter>
        <Link
          href="/tasks"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          View all {totalCount} tasks &rarr;
        </Link>
      </CardFooter>
    </Card>
  );
}
