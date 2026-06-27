"use server";

import { revalidatePath } from "next/cache";
import { ROUTES } from "@/shared/config/constants";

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
  deleteOneNotePage,
  deleteOneNoteSection,
  createOneNotePage,
  createOneNoteSection,
  updateOneNotePageContent,
  updateOneNotePageTitle,
} from "@/features/onenote/server/onenote-service";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import type {
  CreateOneNotePageInput,
  CreateOneNotePageResult,
  CreateOneNoteSectionInput,
  CreateOneNoteSectionResult,
  DeleteOneNotePageInput,
  DeleteOneNotePageResult,
  DeleteOneNoteSectionInput,
  DeleteOneNoteSectionResult,
  UpdateOneNotePageContentInput,
  UpdateOneNotePageContentResult,
  UpdateOneNotePageTitleInput,
  UpdateOneNotePageTitleResult,
} from "@/features/onenote/types";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { normalizeActionError } from "@/features/onenote/actions/onenote-action-errors";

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
    revalidatePath(ROUTES.NOTEBOOK);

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
    revalidatePath(ROUTES.NOTEBOOK);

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
    revalidatePath(ROUTES.NOTEBOOK);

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
    revalidatePath(ROUTES.NOTEBOOK);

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
    revalidatePath(ROUTES.NOTEBOOK);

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
    revalidatePath(ROUTES.NOTEBOOK);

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
