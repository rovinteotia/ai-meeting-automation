import type {
  RequestContext,
  RequestDetails,
  RequestError,
} from "@/shared/observability/request-error";
import { initializeObservability } from "@/shared/observability/observability-reporting";
import { reportRequestError } from "@/shared/observability/request-error";

export async function onRequestError(
  error: RequestError,
  request: RequestDetails,
  context: RequestContext
) {
  await reportRequestError(error, request, context);
}

export function register() {
  initializeObservability();
}
