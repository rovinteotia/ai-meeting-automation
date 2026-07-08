import "server-only";

import { reportObservabilityEvent } from "@/shared/observability/observability-reporting";

type WeeklySyncLogMetadata = Record<string, unknown>;

export function logWeeklySyncEvent(
  message: string,
  metadata?: WeeklySyncLogMetadata
): void {
  void reportObservabilityEvent("observability", message, {
    source: "weekly-transcript-sync",
    metadata,
  });
}
