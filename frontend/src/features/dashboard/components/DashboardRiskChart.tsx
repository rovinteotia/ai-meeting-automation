import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface DashboardRiskChartProps {
  distribution: { name: string; value: number }[];
}

export function DashboardRiskChart({ distribution }: DashboardRiskChartProps) {
  // Ensure a consistent order for the severities
  const order = ["High", "Medium", "Low"];
  const sortedDistribution = [...distribution].sort(
    (a, b) => order.indexOf(a.name) - order.indexOf(b.name)
  );

  const total = sortedDistribution.reduce((acc, curr) => acc + curr.value, 0);
  const max = Math.max(...sortedDistribution.map((item) => item.value), 1); // Avoid division by zero

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "high":
        return "bg-destructive";
      case "medium":
        return "bg-amber-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-muted";
    }
  };

  return (
    <Card className="col-span-1 md:col-span-2 flex flex-col">
      <CardHeader>
        <CardTitle>Risk Severity Analysis</CardTitle>
        <CardDescription>Distribution of identified meeting risks</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col justify-end">
        {total === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground py-4">
            No risks identified yet.
          </div>
        ) : (
          <div className="flex h-[200px] items-end justify-around gap-4 pt-2">
            {sortedDistribution.map((item) => {
              const percentage = (item.value / max) * 100;
              return (
                <div key={item.name} className="flex flex-col items-center justify-end h-full w-full group">
                  <span className="text-sm font-semibold text-muted-foreground mb-2 group-hover:text-foreground transition-colors">
                    {item.value}
                  </span>
                  <div className="w-full max-w-[3rem] sm:max-w-[4rem] flex-1 bg-secondary rounded-t-md relative flex items-end overflow-hidden">
                    <div
                      className={`w-full ${getSeverityColor(item.name)} transition-all duration-500`}
                      style={{ height: `${percentage}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground mt-3">
                    {item.name}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
