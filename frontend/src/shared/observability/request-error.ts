import { APP_LOG_PREFIX } from "@/shared/config/constants";

export type RequestError = Error & { digest?: string };

export type RequestDetails = {
  url: string;
  method: string;
  headers: Record<string, string>;
};

export type RequestContext = {
  routerKind: "Pages Router" | "App Router";
  routePath: string;
  routeType: "render" | "route" | "action" | "middleware";
  renderSource?:
    | "react-server-components"
    | "react-server-components-payload"
    | "server-rendering";
  revalidateReason?: "on-demand" | "stale";
  renderType?: "dynamic" | "dynamic-resume" | "static" | "static-bail";
};

function buildErrorPayload(
  error: RequestError,
  request: RequestDetails,
  context: RequestContext
) {
  return {
    message: error.message,
    stack: error.stack,
    digest: error.digest,
    url: request.url,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    renderSource: context.renderSource,
    renderType: context.renderType,
    revalidateReason: context.revalidateReason,
    timestamp: new Date().toISOString(),
  };
}

export async function reportRequestError(
  error: RequestError,
  request: RequestDetails,
  context: RequestContext
) {
  const payload = buildErrorPayload(error, request, context);

  if (process.env.NODE_ENV !== "production") {
    console.error(`${APP_LOG_PREFIX} onRequestError`, payload);
    return;
  }

  const endpoint = process.env.OBSERVABILITY_ENDPOINT?.trim();
  if (!endpoint) {
    console.error(`${APP_LOG_PREFIX} onRequestError OBSERVABILITY_ENDPOINT is not configured`, payload);
    return;
  }

  try {
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (reportingError) {
    console.error(`${APP_LOG_PREFIX} onRequestError failed to report error`, reportingError);
  }
}

