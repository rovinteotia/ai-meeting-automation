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

const GRAPH_TRANSIENT_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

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

export async function fetchGraphWithRetry(
  url: string,
  options: RequestInit,
  retries = 3,
  backoff = 2000
): Promise<Response> {
  try {
    const res = await fetch(url, options);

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
    if (retries <= 0 || !isRetriableFetchError(error)) {
      throw error;
    }

    const delay = getRetryDelayMs(null, backoff);
    console.warn(
      `${APP_LOG_PREFIX} Graph fetch failed transiently. Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
    );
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

async function getGraphErrorText(res: Response): Promise<string> {
  return res.text().catch(() => "");
}

function isGraphThrottleStatus(status: number): boolean {
  return status === 429;
}

export async function logGraphApiFailure(
  context: string,
  res: Response
): Promise<void> {
  const text = await getGraphErrorText(res);

  if (isGraphThrottleStatus(res.status)) {
    console.warn(`${APP_LOG_PREFIX} Graph API ${res.status} throttled ${context}:`, text);
    return;
  }

  logErrorTrace(`Graph API ${res.status} ${context}`, text);
}
