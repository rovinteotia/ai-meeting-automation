import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui";
import { cn } from "@/shared/utils/cn";

interface KpiCardProps {
  label: string;
  value: number;
  delta: string;
  deltaType: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  isActive?: boolean;
  onClick?: () => void;
}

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
      <CardContent className="flex flex-col gap-1 px-5 py-4">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors",
              isActive && "bg-primary text-primary-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <p className="text-3xl font-semibold leading-none text-foreground">{value}</p>
        {delta && (
          <p className={cn("text-xs font-medium", deltaClassNames[deltaType])}>{delta}</p>
        )}
      </CardContent>
    </Card>
  );
}
