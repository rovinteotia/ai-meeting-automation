import { CheckCircle2, Calendar } from "lucide-react";
import { Badge } from "@/components/ui";
import type { PendingActionItem } from "@/features/dashboard/types/dashboard.types";
import { cn } from "@/shared/utils/cn";
import { format } from "date-fns";

interface ActionItemsPreviewProps {
  items: PendingActionItem[];
}

const statusLabel = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
};

export function ActionItemsPreview({ items }: ActionItemsPreviewProps) {
  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "No date";
    const date = new Date(dateStr);
    return Number.isNaN(date.getTime()) ? "Invalid date" : format(date, "MMM d, yyyy");
  };

  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      {/* Section header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Pending Action Items</h2>
      </div>

      {/* Content */}
      {items.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center text-muted-foreground rounded-2xl border border-dashed bg-muted/20">
          <CheckCircle2 className="h-9 w-9 opacity-20" />
          <p className="text-sm font-medium">No pending tasks from recent meetings.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
          <div className="hidden grid-cols-[1fr_220px_160px_120px] gap-6 border-b border-border bg-muted/30 px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-muted-foreground md:grid">
            <span>Task</span>
            <span>Meeting</span>
            <span>Due Date</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-border">
            {items.map((item) => (
              <div 
                key={item.id} 
                className="grid gap-4 px-6 py-5 transition-all hover:bg-muted/20 md:grid-cols-[1fr_220px_160px_120px] md:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground leading-snug">{item.title}</p>
                </div>

                <div className="min-w-0">
                  <span className="mb-1.5 block text-[10px] font-bold uppercase text-muted-foreground/60 md:hidden">Meeting</span>
                  <Badge variant="secondary" className="max-w-full justify-start truncate bg-secondary/50 px-2.5 py-0.5 font-bold uppercase text-[10px] rounded-lg">
                    <span className="truncate">{item.meetingSubject}</span>
                  </Badge>
                </div>

                <div className="text-sm">
                  <span className="mb-1.5 block text-[10px] font-bold uppercase text-muted-foreground/60 md:hidden">Due Date</span>
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(item.dueDate)}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[10px] font-bold uppercase text-muted-foreground/60 md:hidden">Status</span>
                  <Badge
                    variant={
                      item.status === "overdue"
                        ? "destructive"
                        : item.status === "today"
                          ? "outline"
                          : "secondary"
                    }
                    className={cn(
                      "rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest shadow-sm",
                      item.status === "today" && "border-warning text-warning"
                    )}
                  >
                    {statusLabel[item.status]}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

