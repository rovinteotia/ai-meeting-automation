"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui";

interface AlertBannerProps {
  highRiskCount: number;
}

export function AlertBanner({ highRiskCount }: AlertBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();

  if (highRiskCount <= 0 || dismissed) {
    return null;
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-warning bg-warning/10 p-4 text-warning-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <p className="text-sm font-medium">
          {highRiskCount} high-severity risk(s) from recent meetings need attention
        </p>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto">
        <Button
          type="button"
          variant="ghost"
          className="h-8 rounded-md px-2 text-warning-foreground hover:bg-warning/20 hover:text-warning-foreground"
          onClick={() => router.push("/calendar?filter=high-risk")}
        >
          Review now &rarr;
        </Button>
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
