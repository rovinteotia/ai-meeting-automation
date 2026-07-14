import "server-only";

import { runWithConcurrency } from "@/shared/utils/run-with-concurrency";
import { logErrorTrace } from "@/shared/observability/error-trace";

const LLM_CONCURRENCY = 10;
const LLM_RETRY_COUNT = 3;
const LLM_RETRY_BASE_MS = 2_000;

type ErrorLike = {
  status?: unknown;
  code?: unknown;
  message?: unknown;
  response?: { status?: unknown };
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const errorLike = error as ErrorLike;
  const status = errorLike.status ?? errorLike.response?.status;

  return typeof status === "number" ? status : undefined;
}

export function isRateLimitError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 429) {
    return true;
  }

  return error instanceof Error && /\b429\b|rate limit/i.test(error.message);
}

function getRetryDelayMs(attempt: number): number {
  const exponentialDelay = LLM_RETRY_BASE_MS * 2 ** Math.max(0, attempt - 1);
  return exponentialDelay + Math.floor(Math.random() * 1_000);
}

async function retryLlmCall<T>(
  label: string,
  operation: () => Promise<T>
): Promise<T> {
  for (let attempt = 1; attempt <= LLM_RETRY_COUNT + 1; attempt++) {
    try {
      return await operation();
    } catch (error: unknown) {
      if (!isRateLimitError(error) || attempt > LLM_RETRY_COUNT) {
        throw error;
      }

      const retryDelayMs = getRetryDelayMs(attempt);
      logErrorTrace("LLM rate limit; retrying request", error, {
        label,
        status: getErrorStatus(error),
        attempt,
        retryDelayMs,
      });
      await sleep(retryDelayMs);
    }
  }

  throw new Error(`LLM request failed after retries: ${label}`);
}

export async function runLlmCallWithRetry<T>(
  label: string,
  operation: () => Promise<T>
): Promise<T> {
  let result: T | undefined;

  await runWithConcurrency([operation], LLM_CONCURRENCY, async (task) => {
    result = await retryLlmCall(label, task);
  });

  if (result === undefined) {
    throw new Error(`LLM request returned no result: ${label}`);
  }

  return result;
}

export { LLM_CONCURRENCY };
