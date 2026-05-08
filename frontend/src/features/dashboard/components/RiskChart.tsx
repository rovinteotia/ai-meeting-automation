"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import type { RiskCounts } from "@/features/dashboard/dashboard.types";
import { cn } from "@/shared/utils/cn";

interface RiskChartProps {
  counts: RiskCounts;
}

const riskRows = [
  { key: "high", label: "High", className: "bg-destructive" },
  { key: "medium", label: "Medium", className: "bg-warning" },
  { key: "low", label: "Low", className: "bg-success" },
] as const;

export function RiskChart({ counts }: RiskChartProps) {
  const router = useRouter();
  const maxCount = Math.max(counts.high, counts.medium, counts.low, 1);
  const totalCount = counts.high + counts.medium + counts.low;

  return (
    <Card className="rounded-xl lg:col-span-2">
      <CardHeader>
        <CardTitle>Risk Distribution</CardTitle>
        <CardDescription>Severity split across analysed meeting risks</CardDescription>
      </CardHeader>
      <CardContent>
        {totalCount === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <AlertTriangle className="h-9 w-9" />
            <p className="text-sm">None detected</p>
          </div>
        ) : (
          <div className="space-y-5">
            {riskRows.map((row) => {
              const value = counts[row.key];
              const width = value === 0 ? 4 : Math.max(8, Math.round((value / maxCount) * 100));

              return (
                <button
                  type="button"
                  key={row.key}
                  className="grid w-full grid-cols-[5rem_1fr_2.5rem] items-center gap-3 rounded-md text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => router.push(`/calendar?filter=risk-${row.key}`)}
                >
                  <span className="px-2 text-sm font-medium text-foreground">{row.label}</span>
                  <span className="relative h-9 rounded-md bg-muted">
                    <span
                      className={cn(
                        "absolute left-0 top-1/2 h-4 -translate-y-1/2 rounded-md",
                        row.className
                      )}
                      style={{ width: value === 0 ? "4px" : `${width}%` }}
                    />
                    {value === 0 ? (
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                        None detected
                      </span>
                    ) : null}
                  </span>
                  <span className="text-right text-sm font-semibold text-foreground">{value}</span>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
