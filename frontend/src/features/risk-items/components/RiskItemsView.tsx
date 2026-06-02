import { AlertTriangle } from "lucide-react";

import { RiskItemsList } from "@/features/risk-items/components/RiskItemsList";
import type { RiskItem } from "@/features/risk-items/types";

interface RiskItemsViewProps {
  userRiskItems: RiskItem[];
}

export function RiskItemsView({ userRiskItems }: RiskItemsViewProps) {
  return (
    <div className="flex flex-col gap-8 pb-10">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <AlertTriangle className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            Risk Items
          </h1>
        </div>
        <p className="ml-11 max-w-2xl text-lg text-muted-foreground">
          Risk items assigned to you from recent meetings.
        </p>
      </div>

      <div className="mt-2">
        {userRiskItems.length > 0 ? (
          <RiskItemsList initialRiskItems={userRiskItems} />
        ) : (
          <InitialEmptyState />
        )}
      </div>
    </div>
  );
}

function InitialEmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 py-24">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-border/50 bg-background shadow-sm">
          <AlertTriangle className="h-12 w-12 text-muted-foreground/30" />
        </div>
        <h3 className="text-2xl font-semibold text-foreground">
          No risk items assigned to you
        </h3>
        <p className="mt-2 max-w-sm text-muted-foreground">
          Great job! You do not have any pending risk items assigned to your name at the moment.
        </p>
      </div>
    </div>
  );
}
