import { reportRequestError } from "@/server/observability/request-error";

type InstrumentationError = Error & { digest?: string };

type InstrumentationRequest = {
  url: string;
  method: string;
  headers: Record<string, string>;
};

type InstrumentationContext = {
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

export async function handleRequestError(
  error: InstrumentationError,
  request: InstrumentationRequest,
  context: InstrumentationContext
) {
  await reportRequestError(error, request, context);
}

export function registerObservability() {
  // Initialize observability SDKs here when needed.
}
