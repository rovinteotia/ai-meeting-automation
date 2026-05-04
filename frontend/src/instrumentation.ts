import { reportRequestError } from "@/server/observability/request-error";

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
  await reportRequestError(error, request, context);
}

export function register() {
  // Initialize observability SDKs here when needed.
}
