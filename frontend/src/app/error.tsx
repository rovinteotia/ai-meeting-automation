"use client";

import { useEffect } from "react";
import { FullscreenMessage } from "@/components/feedback/FullscreenMessage";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <FullscreenMessage
      title="Application Error"
      description="We&apos;ve encountered a critical error. Please try again."
      actions={
        <Button onClick={() => reset()} size="lg">
          Try again
        </Button>
      }
    />
  );
}
