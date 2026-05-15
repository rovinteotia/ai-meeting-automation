import { ZodError } from "zod";
import { reportObservabilityEvent } from "@/shared/observability/observability-reporting";

type ErrorMetadata = Record<string, string | number | boolean | null | undefined>;

export function logErrorTrace(
  message: string,
  error: unknown,
  metadata?: ErrorMetadata
) {
  const normalizedError =
    error instanceof ZodError
      ? {
          name: error.name,
          message: error.message,
          issues: error.issues.map((issue) => ({
            code: issue.code,
            path: issue.path.join("."),
            message: issue.message,
          })),
        }
      : error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            stack: error.stack,
          }
        : typeof error === "string"
          ? { value: error }
          : error && typeof error === "object"
            ? JSON.parse(JSON.stringify(error))
            : { value: error };

  const payload = {
    message,
    error: normalizedError,
    metadata,
  };

  void reportObservabilityEvent("application-error", message, payload);
}

