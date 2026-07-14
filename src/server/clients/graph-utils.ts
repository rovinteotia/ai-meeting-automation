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
 * Tighter timeout for transcript-specific Graph API calls.
 * Transcript endpoints either respond quickly or not at all (e.g. when the
 * calling user is not the organizer). A 5s ceiling lets us fail fast and
 * preserve Vercel function budget instead of burning 4 × 15s = 60s in retries.
 */
const GRAPH_TRANSCRIPT_TIMEOUT_MS = 5_000;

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
  // Cast to `any` because TypeScript's lib.dom.d.ts doesn't include AbortSignal.any yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (callerSignal && typeof (AbortSignal as any).any === "function") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { signal: (AbortSignal as any).any([controller.signal, callerSignal]) as AbortSignal, cleanup };
  }

  // Fallback: propagate caller abort into our controller.
  if (callerSignal) {
    callerSignal.addEventListener("abort", () => controller.abort(callerSignal.reason), { once: true });
  }

  return { signal: controller.signal, cleanup };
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

export {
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
};
