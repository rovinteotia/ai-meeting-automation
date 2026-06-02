"use client";

import { useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui";

interface AlertBannerProps {
  highRiskCount: number;
  failedAnalysisCount: number;
  onReview: () => void;
  onReviewFailures: () => void;
}

export function AlertBanner({
  highRiskCount,
  failedAnalysisCount,
  onReview,
  onReviewFailures,
}: AlertBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const hasAlerts = highRiskCount > 0 || failedAnalysisCount > 0;

  if (!hasAlerts || dismissed) {
    return null;
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-warning bg-warning/10 p-4 text-warning-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-1 text-sm font-medium">
          {highRiskCount > 0 ? (
            <p>{highRiskCount} high-severity risk(s) from recent meetings need attention</p>
          ) : null}
          {failedAnalysisCount > 0 ? (
            <p>{failedAnalysisCount} meeting analysis attempt(s) failed and can be retried</p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {highRiskCount > 0 ? (
          <Button
            type="button"
            variant="ghost"
            className="h-8 rounded-md px-2 text-warning-foreground hover:bg-warning/20 hover:text-warning-foreground"
            onClick={onReview}
          >
            Review risks &rarr;
          </Button>
        ) : null}
        {failedAnalysisCount > 0 ? (
          <Button
            type="button"
            variant="ghost"
            className="h-8 rounded-md px-2 text-warning-foreground hover:bg-warning/20 hover:text-warning-foreground"
            onClick={onReviewFailures}
          >
            Review failures &rarr;
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-md text-warning-foreground hover:bg-warning/20 hover:text-warning-foreground"
          aria-label="Dismiss alert"
          onClick={() => setDismissed(true)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
