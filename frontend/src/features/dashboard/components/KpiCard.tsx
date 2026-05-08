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
}: KpiCardProps) {
  return (
    <Card className="relative rounded-xl">
      <CardContent className="flex min-h-40 flex-col gap-3 pt-2">
        <div className="flex justify-end">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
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
            className={cn("h-full rounded-md", barColorClassNames[barColor])}
            style={{ width: `${Math.max(0, Math.min(100, barPercent))}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
