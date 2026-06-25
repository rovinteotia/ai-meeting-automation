import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import { GraphApiError } from "@/server/clients/graph-client";
import { OneNoteNotebookNotFoundInDriveError } from "@/features/onenote/server/onenote-notebook-service";

export type ActionErrorResult = {
  error: string;
  errorCode: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
};

export function normalizeActionError(error: unknown): ActionErrorResult {
  if (error instanceof OneNotePermissionError) {
    return {
      error: error.message,
      errorCode: "forbidden",
    };
  }

  if (error instanceof OneNoteNotebookNotFoundInDriveError) {
    return {
      error: error.message,
      errorCode: "not_found_in_drive",
    };
  }

  if (error instanceof GraphApiError) {
    if (
      error.status === 503 ||
      error.code === "10002" ||
      error.code === "10003" ||
      error.code === "10007" ||
      error.code === "30103"
    ) {
      return {
        error: "OneNote is temporarily unavailable right now. Please try again in a moment.",
        errorCode: "service_unavailable",
      };
    }
  }

  return {
    error: error instanceof Error ? error.message : "OneNote request failed. Please try again.",
    errorCode: "unknown",
  };
}
