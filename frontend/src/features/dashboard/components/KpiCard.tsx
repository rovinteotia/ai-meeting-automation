import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui";
import { cn } from "@/shared/utils/cn";

interface KpiCardProps {
  label: string;
  value: number;
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  barPercent: number;
  barColor: "green" | "teal" | "amber" | "red";
  isActive?: boolean;
  onClick?: () => void;
}

const barColorClassNames = {
  green: "bg-success",
  teal: "bg-info",
  amber: "bg-warning",
  red: "bg-destructive",
};

const deltaClassNames = {
  positive: "text-success",
  negative: "text-destructive",
  neutral: "text-muted-foreground",
};

export function KpiCard({
  label,
  value,
  delta,
  deltaType,
  icon: Icon,
  barPercent,
  barColor,
  isActive,
  onClick,
}: KpiCardProps) {
  return (
    <Card
      className={cn(
        "relative cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-primary/20",
        isActive && "ring-2 ring-primary ring-offset-2"
      )}
      onClick={onClick}
    >
      <CardContent className="flex min-h-40 flex-col gap-3 p-5">
        <div className="flex justify-end">
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors",
              isActive && "bg-primary text-primary-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-3xl font-semibold leading-none text-foreground">{value}</p>
        </div>
        <p className={cn("text-xs font-medium", deltaClassNames[deltaType])}>{delta}</p>
        <div className="mt-auto h-1.5 overflow-hidden rounded-md bg-muted">
          <div
            className={cn("h-full rounded-md transition-all duration-500", barColorClassNames[barColor])}
            style={{ width: `${Math.max(0, Math.min(100, barPercent))}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
