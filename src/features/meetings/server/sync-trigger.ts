import "server-only";
import { after } from "next/server";
import { logErrorTrace } from "@/shared/observability/error-trace";

/**
 * Triggers the background processing chain via the /api/sync/process route.
 * Uses Next.js `after()` to ensure this happens asynchronously outside the request lifecycle.
 */
export function kickoffProcessingChain(): void {
  const secret = process.env.CRON_SECRET || "";
  const isLocal = process.env.NODE_ENV !== "production";
  
  if (!secret && !isLocal) {
    throw new Error("CRON_SECRET environment variable is missing. It is required in production to authorize the background processor.");
  }

  const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : `http://localhost:${process.env.PORT ?? 3000}`;

  after(
    fetch(`${baseUrl}/api/sync/process`, {
      headers: {
        Authorization: `Bearer ${secret}`,
        "x-chain-depth": "0",
      },
    }).catch((error: unknown) => {
      logErrorTrace("Failed to kickoff processing chain", error);
    })
  );
}
