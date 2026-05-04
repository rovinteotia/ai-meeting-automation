"use client";

import { useEffect } from "react";
import { InlineErrorState } from "@/components/feedback/InlineErrorState";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error(error);
  }, [error]);

  return (
    <InlineErrorState
      title="Something went wrong!"
      description="An error occurred while loading the dashboard. Please try again or contact support if the problem persists."
      icon={
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-10 w-10" />
        </div>
      }
      actions={
        <>
          <Button onClick={() => reset()} variant="default">
            <RefreshCcw className="mr-2 h-4 w-4" />
            Try again
          </Button>
          <Button onClick={() => window.location.reload()} variant="outline">
            Refresh Page
          </Button>
        </>
      }
    />
  );
}
