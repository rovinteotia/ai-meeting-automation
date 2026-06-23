import { z } from "zod";
import { APP_LOG_PREFIX } from "@/shared/config/constants";

const observabilityEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  OBSERVABILITY_ENDPOINT: z.string().url().optional(),
});

type ObservabilityEvent = {
  category: "request-error" | "application-error" | "observability";
  message: string;
  payload: unknown;
  timestamp: string;
};

function getObservabilityConfig() {
  return observabilityEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    OBSERVABILITY_ENDPOINT: process.env.OBSERVABILITY_ENDPOINT?.trim() || undefined,
  });
}

function logLocally(event: ObservabilityEvent) {
  console.error(`${APP_LOG_PREFIX} ${JSON.stringify(event, null, 2)}`);
}

export async function reportObservabilityEvent(
  category: ObservabilityEvent["category"],
  message: string,
  payload: unknown
) {
  const event: ObservabilityEvent = {
    category,
    message,
    payload,
    timestamp: new Date().toISOString(),
  };

  const config = getObservabilityConfig();

  if (config.NODE_ENV !== "production") {
    logLocally(event);
    return;
  }

  if (!config.OBSERVABILITY_ENDPOINT) {
    logLocally({
      ...event,
      category: "observability",
      message: "OBSERVABILITY_ENDPOINT is not configured",
    });
    return;
  }

  try {
    await fetch(config.OBSERVABILITY_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
  } catch (error) {
    logLocally({
      category: "observability",
      message: "Failed to report observability event",
      payload: {
        reportingError:
          error instanceof Error
            ? { name: error.name, message: error.message, stack: error.stack }
            : error,
        originalEvent: event,
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export function initializeObservability() {
  const config = getObservabilityConfig();

  if (config.NODE_ENV === "production" && !config.OBSERVABILITY_ENDPOINT) {
    logLocally({
      category: "observability",
      message: "Observability initialized without OBSERVABILITY_ENDPOINT",
      payload: {
        recommendation:
          "Set OBSERVABILITY_ENDPOINT to enable production error shipping.",
      },
      timestamp: new Date().toISOString(),
    });
  }
}
