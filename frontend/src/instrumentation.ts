import {
  handleRequestError,
  registerObservability,
} from "@/server/observability/instrumentation";

export const onRequestError = handleRequestError;
export const register = registerObservability;
