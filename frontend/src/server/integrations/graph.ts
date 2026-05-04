import { APP_LOG_PREFIX } from "@/config/constants";

// ---------------------------------------------------------------------------
// Custom Error Class
// ---------------------------------------------------------------------------

/**
 * Thrown when Microsoft Graph rejects a request due to an invalid or expired
 * access token. Callers should redirect users to re-authenticate.
 */
export class GraphAuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GraphAuthError";
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Fetch Helpers
// ---------------------------------------------------------------------------

/**
 * A small Graph-aware fetch wrapper with retry handling for rate limits.
 */
export async function fetchGraphWithRetry(
  url: string,
  options: RequestInit,
  retries = 3,
  backoff = 2000
): Promise<Response> {
  const res = await fetch(url, options);

  if (res.status === 429 && retries > 0) {
    const retryAfter = res.headers.get("Retry-After");
    let delay = retryAfter ? parseInt(retryAfter, 10) * 1000 : backoff;

    delay = delay + Math.random() * 1000;

    console.warn(
      `[Graph API 429] Throttled. Retrying in ${Math.round(delay)}ms... (${retries} retries left)`
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
    return fetchGraphWithRetry(url, options, retries - 1, backoff * 1.5);
  }

  return res;
}

export async function assertGraphAuth(res: Response): Promise<void> {
  if (res.status !== 401) {
    return;
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  const message = body?.error?.message ?? "Access token is invalid or expired.";

  console.error("[GraphAuthError]", message);
  throw new GraphAuthError(401, message);
}

export async function getGraphErrorText(res: Response): Promise<string> {
  return res.text().catch(() => "");
}

export function isGraphThrottleStatus(status: number): boolean {
  return status === 429;
}

export async function logGraphApiFailure(context: string, res: Response): Promise<void> {
  const text = await getGraphErrorText(res);

  if (isGraphThrottleStatus(res.status)) {
    console.warn(`${APP_LOG_PREFIX} Graph API ${res.status} throttled ${context}:`, text);
    return;
  }

  console.error(`${APP_LOG_PREFIX} Graph API ${res.status} ${context}:`, text);
}
