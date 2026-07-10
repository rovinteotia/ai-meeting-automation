import "server-only";
import { after } from "next/server";
import { headers } from "next/headers";
import { logErrorTrace } from "@/shared/observability/error-trace";

/**
 * Triggers the background processing chain via the /api/sync/process route.
 * Uses Next.js `after()` to ensure this happens asynchronously outside the request lifecycle.
 */
export async function kickoffProcessingChain(): Promise<void> {
  const secret = process.env.CRON_SECRET || "";
  const isLocal = process.env.NODE_ENV !== "production";
  
  if (!secret && !isLocal) {
    throw new Error("CRON_SECRET environment variable is missing. It is required in production to authorize the background processor.");
  }

  const headersList = await headers();
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host");
  let baseUrl = "";
  if (host) {
    const isLocalHost = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
    baseUrl = `${isLocalHost ? "http" : "https"}://${host}`;
  } else {
    baseUrl = process.env.APP_BASE_URL && !process.env.APP_BASE_URL.includes("localhost")
      ? process.env.APP_BASE_URL.endsWith('/') ? process.env.APP_BASE_URL.slice(0, -1) : process.env.APP_BASE_URL
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.NEXTAUTH_URL && !process.env.NEXTAUTH_URL.includes("localhost")
          ? process.env.NEXTAUTH_URL.endsWith('/') ? process.env.NEXTAUTH_URL.slice(0, -1) : process.env.NEXTAUTH_URL
          : `http://localhost:${process.env.PORT ?? 3000}`;
  }

  after(
    fetch(`${baseUrl}/api/sync/process`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "x-chain-depth": "0",
      },
    })
      .then((res) => {
        if (!res.ok) {
          logErrorTrace(`[kickoffProcessingChain] Failed to trigger sync process. URL: ${baseUrl}/api/sync/process, Status: ${res.status}`, new Error("Failed to trigger sync"));
        }
      })
      .catch((error: unknown) => {
        logErrorTrace(`[kickoffProcessingChain] Network error triggering sync process at ${baseUrl}/api/sync/process`, error);
      })
  );
}
