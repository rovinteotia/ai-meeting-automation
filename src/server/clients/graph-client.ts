import { APP_LOG_PREFIX } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  GraphAuthError,
  GraphApiError,
  type GraphApiFailureDetails,
} from "./graph-errors";
import {
  isGraphTransientStatus,
  isRetriableFetchError,
  getRetryDelayMs,
  GRAPH_REQUEST_TIMEOUT_MS,
  GRAPH_TRANSCRIPT_TIMEOUT_MS,
  buildSignalWithTimeout,
  cleanGraphErrorMessage,
  buildGraphFallbackMessage,
  parseGraphErrorBody,
  getRequestId,
} from "./graph-utils";

export { GraphAuthError, GraphApiError };
export type { GraphApiFailureDetails };
export { GRAPH_TRANSCRIPT_TIMEOUT_MS };

function getRequiredScopeHint(context: string): string | undefined {
  const normalizedContext = context.toLowerCase();

  if (normalizedContext.includes("calendar")) {
    return "Calendars.Read";
  }

  if (
    normalizedContext.includes("transcript") ||
    normalizedContext.includes("online meeting")
  ) {
    return "OnlineMeetings.Read";
  }

  if (normalizedContext.includes("onenote")) {
    return "Notes.ReadWrite";
  }

  return undefined;
}

export async function fetchGraphWithRetry(
  url: string,
  options: RequestInit,
  retries = 3,
  backoff = 2000
): Promise<Response> {
  const { signal, cleanup } = buildSignalWithTimeout(options, GRAPH_REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { ...options, signal });
    cleanup();

    if (isGraphTransientStatus(res.status) && retries > 0) {
      const delay = getRetryDelayMs(res, backoff);

      console.warn(
        `${APP_LOG_PREFIX} Graph API ${res.status} transient failure. Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchGraphWithRetry(url, options, retries - 1, backoff * 1.5);
    }

    return res;
  } catch (error) {
    cleanup();

    const isTimeout =
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError") &&
      error.message.includes("timed out");

    if (isTimeout) {
      console.warn(
        `${APP_LOG_PREFIX} Graph API request timed out after ${GRAPH_REQUEST_TIMEOUT_MS}ms. Retrying... (${retries} retries left)`
      );
    }

    // Propagate immediately if no retries left OR error is not retriable (and not our own timeout).
    if (retries <= 0 || (!isTimeout && !isRetriableFetchError(error))) {
      throw error;
    }

    const delay = getRetryDelayMs(null, backoff);
    if (!isTimeout) {
      console.warn(
        `${APP_LOG_PREFIX} Graph fetch failed transiently. Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    return fetchGraphWithRetry(url, options, retries - 1, backoff * 1.5);
  }
}

/**
 * Optimised variant for transcript-specific Graph API calls.
 *
 * Key differences from fetchGraphWithRetry:
 * - Uses GRAPH_TRANSCRIPT_TIMEOUT_MS (5s) instead of 15s per attempt.
 * - Maximum 1 retry instead of 3, because a timeout on transcript endpoints
 *   almost always means the caller is not the meeting organizer — not a
 *   transient blip — so more retries just burn Vercel function budget.
 * - On timeout, does NOT retry at all (throws immediately) so the pipeline
 *   can mark the meeting as failed and move on quickly.
 */
export async function fetchGraphTranscriptWithRetry(
  url: string,
  options: RequestInit,
  retries = 1
): Promise<Response> {
  const { signal, cleanup } = buildSignalWithTimeout(options, GRAPH_TRANSCRIPT_TIMEOUT_MS);

  try {
    const res = await fetch(url, { ...options, signal });
    cleanup();

    // Only retry on 503/429 transient failures — not on 403/404 (organizer issues)
    if ((res.status === 503 || res.status === 429) && retries > 0) {
      const delay = getRetryDelayMs(res, 1000);
      console.warn(
        `${APP_LOG_PREFIX} Graph transcript API ${res.status} transient. Retrying in ${Math.round(delay)}ms... (${retries} left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchGraphTranscriptWithRetry(url, options, retries - 1);
    }

    return res;
  } catch (error) {
    cleanup();

    const isTimeout =
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError") &&
      error.message.includes("timed out");

    if (isTimeout) {
      console.warn(
        `${APP_LOG_PREFIX} Graph transcript API timed out after ${GRAPH_TRANSCRIPT_TIMEOUT_MS}ms — failing fast (not retrying).`
      );
    }

    // Always throw on timeout or any other error — no further retries
    throw error;
  }
}

export async function assertGraphAuth(res: Response): Promise<void> {
  if (res.status !== 401) {
    return;
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  const message = body?.error?.message ?? "Access token is invalid or expired.";

  logErrorTrace("GraphAuthError", message, { status: 401 });
  throw new GraphAuthError(401, message);
}

export async function logGraphApiFailure(
  context: string,
  res: Response
): Promise<GraphApiFailureDetails> {
  const body = await parseGraphErrorBody(res);
  const error = body.error ?? {};
  const message =
    cleanGraphErrorMessage(error.message ?? body.message ?? "") ||
    buildGraphFallbackMessage(res.status, context);
  const details: GraphApiFailureDetails = {
    status: res.status,
    context,
    message,
    code: error.code ?? body.code,
    requestId: getRequestId(res, body),
    rawBody: JSON.stringify(body),
  };
  const requiredScope = res.status === 403 ? getRequiredScopeHint(context) : undefined;

  if (res.status === 429) {
    console.warn(`${APP_LOG_PREFIX} Graph API ${res.status} throttled ${context}:`, details.message);
    return details;
  }

  logErrorTrace(`Graph API ${res.status} ${context}`, details.message, {
    code: details.code,
    requestId: details.requestId,
    requiredScope,
  });
  return details;
}

export async function throwGraphApiFailure(
  context: string,
  res: Response,
  friendlyAction: string
): Promise<never> {
  const details = await logGraphApiFailure(context, res);

  throw new GraphApiError(details.status, `Failed to ${friendlyAction}.`, {
    code: details.code,
    requestId: details.requestId,
    retryable: details.status === 429 || details.status === 503 || details.code === "10002" || details.code === "10003" || details.code === "10007" || details.code === "30103",
  });
}
