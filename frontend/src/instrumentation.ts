// Instrumentation file — runs in the Node.js runtime at server start.
// Ref: NEXTJS15_BEST_PRACTICES.md §10 Enhanced Observability

/**
 * Called by Next.js whenever a request-time error occurs during:
 *   - React Server Component rendering
 *   - Server Actions
 *   - API Route handlers
 *   - Middleware
 *
 * Replace the console.error body with a call to your observability
 * platform (Sentry, Datadog, etc.) in production.
 */
export async function onRequestError(
  error: Error & { digest?: string },
  request: {
    url: string;
    method: string;
    headers: Record<string, string>;
  },
  context: {
    routerKind: "Pages Router" | "App Router";
    routePath: string;
    routeType: "render" | "route" | "action" | "middleware";
    renderSource?:
      | "react-server-components"
      | "react-server-components-payload"
      | "server-rendering";
    revalidateReason?: "on-demand" | "stale";
    renderType?: "dynamic" | "dynamic-resume" | "static" | "static-bail";
  }
) {
  // In development: log structured error to terminal for quick debugging
  if (process.env.NODE_ENV !== "production") {
    console.error("[onRequestError]", {
      message: error.message,
      digest: error.digest,
      url: request.url,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    });
    return;
  }

  // In production: forward to your observability platform
  // Example — replace this with Sentry.captureException(error) or similar:
  try {
    await fetch(process.env.OBSERVABILITY_ENDPOINT ?? "", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
        digest: error.digest,
        url: request.url,
        context,
        timestamp: new Date().toISOString(),
      }),
    });
  } catch {
    // Never let observability failures crash the app
    console.error("[onRequestError] Failed to report error to observability endpoint");
  }
}

export function register() {
  // Initialize observability SDKs here (e.g. Sentry.init)
  // Ref: NEXTJS15_BEST_PRACTICES.md §10
}
