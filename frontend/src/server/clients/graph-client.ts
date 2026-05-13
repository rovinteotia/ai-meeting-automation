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

