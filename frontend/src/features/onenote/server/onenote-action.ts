"use server";
import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import {
  createOneNotePageSchema,
  createOneNoteSectionSchema,
} from "@/features/onenote/lib/onenote-detail-schema";
import { createOneNoteNotebookSchema } from "@/features/onenote/lib/onenote-notebook-schema";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import {
  createOneNoteNotebook,
  createOneNotePage,
  createOneNoteSection,
} from "@/features/onenote/server/onenote-service";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import type {
  CreateOneNoteNotebookInput,
  CreateOneNoteNotebookResult,
  CreateOneNotePageInput,
  CreateOneNotePageResult,
  CreateOneNoteSectionInput,
  CreateOneNoteSectionResult,
} from "@/features/onenote/types/onenote-types";
import { logErrorTrace } from "@/shared/observability/error-trace";

function normalizeActionError(
  error: unknown
): Pick<CreateOneNoteNotebookResult, "error" | "errorCode"> {
  if (error instanceof OneNotePermissionError) {
    return {
      error: error.message,
      errorCode: "forbidden",
    };
  }

  return {
    error:
      error instanceof Error
        ? error.message
        : "Failed to create the OneNote notebook.",
    errorCode: "unknown",
  };
}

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

export async function createOneNoteSectionAction(
  input: CreateOneNoteSectionInput
): Promise<CreateOneNoteSectionResult> {
  const parsed = createOneNoteSectionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid section name.",
      errorCode: "validation",
    };
  }

  try {
    const section = await withDashboardSession((session) =>
      createOneNoteSection(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
      section,
    };
  } catch (error) {
    logErrorTrace("createOneNoteSectionAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

export async function createOneNotePageAction(
  input: CreateOneNotePageInput
): Promise<CreateOneNotePageResult> {
  const parsed = createOneNotePageSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid page title.",
      errorCode: "validation",
    };
  }

  try {
    const page = await withDashboardSession((session) =>
      createOneNotePage(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
      page,
    };
  } catch (error) {
    logErrorTrace("createOneNotePageAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}
