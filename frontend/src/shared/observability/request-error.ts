import { reportObservabilityEvent } from "@/shared/observability/observability-reporting";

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
  await reportObservabilityEvent("request-error", "onRequestError", payload);
}
