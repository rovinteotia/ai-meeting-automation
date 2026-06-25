"use server";

import { withDashboardSession } from "@/features/auth/server/session";
import {
  deleteOneNoteNotebookSchema,
  createOneNoteNotebookSchema,
  updateOneNoteNotebookSchema,
} from "@/features/onenote/lib/onenote-notebook-schema";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import { GraphApiError } from "@/server/clients/graph-client";
import {
  createOneNoteNotebook,
  deleteOneNoteNotebook,
  updateOneNoteNotebook,
  OneNoteNotebookNotFoundInDriveError,
} from "@/features/onenote/server/onenote-service";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import type {
  CreateOneNoteNotebookInput,
  CreateOneNoteNotebookResult,
  DeleteOneNoteNotebookInput,
  DeleteOneNoteNotebookResult,
  UpdateOneNoteNotebookInput,
  UpdateOneNoteNotebookResult,
} from "@/features/onenote/types";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { normalizeActionError } from "@/features/onenote/actions/onenote-action-errors";

export async function createOneNoteNotebookAction(
  input: CreateOneNoteNotebookInput
): Promise<CreateOneNoteNotebookResult> {
  const parsed = createOneNoteNotebookSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid notebook name.",
      errorCode: "validation",
    };
  }

  try {
    const notebook = await withDashboardSession((session) =>
      createOneNoteNotebook(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
      notebook,
    };
  } catch (error) {
    logErrorTrace("createOneNoteNotebookAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

export async function updateOneNoteNotebookAction(
  input: UpdateOneNoteNotebookInput
): Promise<UpdateOneNoteNotebookResult> {
  const parsed = updateOneNoteNotebookSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid notebook name.",
      errorCode: "validation",
    };
  }

  try {
    const notebook = await withDashboardSession((session) =>
      updateOneNoteNotebook(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
      notebook,
    };
  } catch (error) {
    logErrorTrace("updateOneNoteNotebookAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

export async function deleteOneNoteNotebookAction(
  input: DeleteOneNoteNotebookInput
): Promise<DeleteOneNoteNotebookResult> {
  const parsed = deleteOneNoteNotebookSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid notebook ID.",
      errorCode: "validation",
    };
  }

  try {
    await withDashboardSession((session) =>
      deleteOneNoteNotebook(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
    };
  } catch (error) {
    logErrorTrace("deleteOneNoteNotebookAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

// Re-export error types so existing consumers don't need to change imports
export { OneNotePermissionError, OneNoteNotebookNotFoundInDriveError };
