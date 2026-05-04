import { APP_LOG_PREFIX } from "@/config/constants";

type ErrorMetadata = Record<string, string | number | boolean | null | undefined>;

export function getUiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function logErrorTrace(message: string, error: unknown, metadata?: ErrorMetadata) {
  const normalizedError =
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          stack: error.stack,
        }
      : { value: error };

  console.error(APP_LOG_PREFIX, {
    message,
    error: normalizedError,
    metadata,
  });
}
