"use server";
import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import {
  createOneNotePageSchema,
  createOneNoteSectionSchema,
  deleteOneNotePageSchema,
  deleteOneNoteSectionSchema,
  updateOneNotePageContentSchema,
  updateOneNotePageTitleSchema,
} from "@/features/onenote/lib/onenote-detail-schema";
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
  deleteOneNotePage,
  deleteOneNoteSection,
  createOneNotePage,
  createOneNoteSection,
  updateOneNoteNotebook,
  updateOneNotePageContent,
  updateOneNotePageTitle,
  OneNoteNotebookNotFoundInDriveError,
} from "@/features/onenote/server/onenote-service";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import type {
  CreateOneNoteNotebookInput,
  CreateOneNoteNotebookResult,
  CreateOneNotePageInput,
  CreateOneNotePageResult,
  CreateOneNoteSectionInput,
  CreateOneNoteSectionResult,
  DeleteOneNoteNotebookInput,
  DeleteOneNoteNotebookResult,
  DeleteOneNotePageInput,
  DeleteOneNotePageResult,
  DeleteOneNoteSectionInput,
  DeleteOneNoteSectionResult,
  UpdateOneNoteNotebookInput,
  UpdateOneNoteNotebookResult,
  UpdateOneNotePageContentInput,
  UpdateOneNotePageContentResult,
  UpdateOneNotePageTitleInput,
  UpdateOneNotePageTitleResult,
} from "@/features/onenote/types";
import { logErrorTrace } from "@/shared/observability/error-trace";

type ActionErrorResult = {
  error: string;
  errorCode: "forbidden" | "validation" | "service_unavailable" | "not_found_in_drive" | "unknown";
};

function normalizeActionError(error: unknown): ActionErrorResult {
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

export async function deleteOneNoteSectionAction(
  input: DeleteOneNoteSectionInput
): Promise<DeleteOneNoteSectionResult> {
  const parsed = deleteOneNoteSectionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid section ID.",
      errorCode: "validation",
    };
  }

  try {
    const deletedPageCount = await withDashboardSession((session) =>
      deleteOneNoteSection(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
      deletedPageCount,
    };
  } catch (error) {
    logErrorTrace("deleteOneNoteSectionAction failed", error);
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

export async function deleteOneNotePageAction(
  input: DeleteOneNotePageInput
): Promise<DeleteOneNotePageResult> {
  const parsed = deleteOneNotePageSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid page ID.",
      errorCode: "validation",
    };
  }

  try {
    await withDashboardSession((session) =>
      deleteOneNotePage(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
    };
  } catch (error) {
    logErrorTrace("deleteOneNotePageAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

export async function updateOneNotePageTitleAction(
  input: UpdateOneNotePageTitleInput
): Promise<UpdateOneNotePageTitleResult> {
  const parsed = updateOneNotePageTitleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid page title.",
      errorCode: "validation",
    };
  }

  try {
    await withDashboardSession((session) =>
      updateOneNotePageTitle(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
    };
  } catch (error) {
    logErrorTrace("updateOneNotePageTitleAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}

export async function updateOneNotePageContentAction(
  input: UpdateOneNotePageContentInput
): Promise<UpdateOneNotePageContentResult> {
  const parsed = updateOneNotePageContentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid page content.",
      errorCode: "validation",
    };
  }

  try {
    await withDashboardSession((session) =>
      updateOneNotePageContent(session.accessToken, parsed.data)
    );
    clearOneNoteRuntimeCache();

    return {
      success: true,
    };
  } catch (error) {
    logErrorTrace("updateOneNotePageContentAction failed", error);
    return {
      success: false,
      ...normalizeActionError(error),
    };
  }
}
