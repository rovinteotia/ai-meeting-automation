import { APP_LOG_PREFIX } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";

export class GraphAuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GraphAuthError";
    this.status = status;
  }
}

export class GraphApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly requestId?: string;
  public readonly retryable: boolean;

  constructor(
    status: number,
    message: string,
    options?: {
      code?: string;
      requestId?: string;
      retryable?: boolean;
    }
  ) {
    super(message);
    this.name = "GraphApiError";
    this.status = status;
    this.code = options?.code;
    this.requestId = options?.requestId;
    this.retryable = options?.retryable ?? (status === 429 || status === 503);
  }
}

const GRAPH_TRANSIENT_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

type GraphErrorBody = {
  error?: {
    code?: string;
    message?: string;
    innerError?: {
      requestId?: string;
      date?: string;
    };
  };
  message?: string;
  code?: string;
};

export interface GraphApiFailureDetails {
  status: number;
  context: string;
  message: string;
  code?: string;
  requestId?: string;
  rawBody?: string;
}

function isGraphTransientStatus(status: number): boolean {
  return GRAPH_TRANSIENT_STATUS_CODES.has(status);
}

function isRetriableFetchError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.name === "AbortError" ||
    error.name === "TypeError" ||
    /fetch failed/i.test(error.message) ||
    /network/i.test(error.message) ||
    /timeout/i.test(error.message)
  );
}

function getRetryDelayMs(res: Response | null, backoff: number): number {
  const retryAfter = res?.headers.get("Retry-After");
  const retryAfterSeconds = retryAfter ? Number.parseInt(retryAfter, 10) : Number.NaN;
  const baseDelay = Number.isNaN(retryAfterSeconds) ? backoff : retryAfterSeconds * 1000;

  return baseDelay + Math.random() * 1000;
}

/** Maximum ms to wait for a single Graph API attempt before aborting. */
const GRAPH_REQUEST_TIMEOUT_MS = 15_000;

/**
 * Merges a per-attempt timeout signal with any signal already present in
 * `options`, so both the caller's cancellation and the timeout are respected.
 */
function buildSignalWithTimeout(
  options: RequestInit,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(new DOMException("Graph API request timed out", "TimeoutError")), timeoutMs);
  const cleanup = () => clearTimeout(timerId);

  const callerSignal = options.signal instanceof AbortSignal ? options.signal : null;

  // AbortSignal.any() merges multiple signals (Node 18.17+ / modern browsers).
  if (callerSignal && typeof AbortSignal.any === "function") {
    return { signal: AbortSignal.any([controller.signal, callerSignal]), cleanup };
  }

  // Fallback: propagate caller abort into our controller.
  if (callerSignal) {
    callerSignal.addEventListener("abort", () => controller.abort(callerSignal.reason), { once: true });
  }

  return { signal: controller.signal, cleanup };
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

function cleanGraphErrorMessage(message: string): string {
  return message.replace(/\s+/g, " ").trim();
}

function buildGraphFallbackMessage(status: number, context: string): string {
  if (status === 503) {
    return `Microsoft Graph is temporarily unavailable while ${context}. Please try again in a moment.`;
  }

  if (status === 429) {
    return `Microsoft Graph is rate limiting requests while ${context}. Please retry shortly.`;
  }

  return `Microsoft Graph returned HTTP ${status} while ${context}.`;
}

async function parseGraphErrorBody(res: Response): Promise<GraphErrorBody> {
  const rawBody = await res.text().catch(() => "");

  if (!rawBody) {
    return {};
  }

  try {
    return JSON.parse(rawBody) as GraphErrorBody;
  } catch {
    return { message: rawBody };
  }
}

function getRequestId(res: Response, body: GraphErrorBody): string | undefined {
  return (
    body.error?.innerError?.requestId ??
    res.headers.get("request-id") ??
    res.headers.get("client-request-id") ??
    res.headers.get("x-ms-request-id") ??
    undefined
  );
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

  if (res.status === 429) {
    console.warn(`${APP_LOG_PREFIX} Graph API ${res.status} throttled ${context}:`, details.message);
    return details;
  }

  logErrorTrace(`Graph API ${res.status} ${context}`, details.message, {
    code: details.code,
    requestId: details.requestId,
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
