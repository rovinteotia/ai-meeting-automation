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

import { APP_CONFIG } from "@/shared/config/constants";
import { DashboardSession } from "@/features/auth/server/session";
import { deleteWeeklyTranscriptSummariesBySeries, deleteWeeklyTranscriptSummaryById } from "@/features/meetings/server/weekly-transcript-store";

type ActionResult = { success: boolean; error?: string; errorCode?: string };

async function exec<T>(
  input: unknown,
  schema: { safeParse: (x: unknown) => { success: boolean; data?: T; error?: { issues: { message: string }[] } } },
  defaultMsg: string,
  label: string,
  fn: (session: DashboardSession, data: T) => Promise<Record<string, unknown>>
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error?.issues[0]?.message ?? defaultMsg, errorCode: "validation" };
  try {
    const extra = await withDashboardSession(s => fn(s, parsed.data!));
    clearOneNoteRuntimeCache(); revalidatePath(ROUTES.NOTEBOOK);
    return { success: true, ...extra };
  } catch (error) {
    logErrorTrace(`${label} failed`, error);
    return { success: false, ...normalizeActionError(error) };
  }
}

export async function createOneNoteSectionAction(input: CreateOneNoteSectionInput): Promise<CreateOneNoteSectionResult> {
  return exec(input, createOneNoteSectionSchema, "Invalid section name.", "createOneNoteSectionAction", (session, data) =>
    createOneNoteSection(session.accessToken, data).then(section => ({ section }))) as Promise<CreateOneNoteSectionResult>;
}

export async function deleteOneNoteSectionAction(input: DeleteOneNoteSectionInput): Promise<DeleteOneNoteSectionResult> {
  return exec(input, deleteOneNoteSectionSchema, "Invalid section ID.", "deleteOneNoteSectionAction", async (session, data) => {
    if (!APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
      if (!session.user?.email) throw new Error("Unauthorized");
      const deletedPageCount = await deleteWeeklyTranscriptSummariesBySeries(session.user.email, data.sectionId);
      return { deletedPageCount };
    }
    const deletedPageCount = await deleteOneNoteSection(session.accessToken, data);
    return { deletedPageCount };
  }) as Promise<DeleteOneNoteSectionResult>;
}

export async function createOneNotePageAction(input: CreateOneNotePageInput): Promise<CreateOneNotePageResult> {
  return exec(input, createOneNotePageSchema, "Invalid page title.", "createOneNotePageAction", (session, data) =>
    createOneNotePage(session.accessToken, data).then(page => ({ page }))) as Promise<CreateOneNotePageResult>;
}

export async function deleteOneNotePageAction(input: DeleteOneNotePageInput): Promise<DeleteOneNotePageResult> {
  return exec(input, deleteOneNotePageSchema, "Invalid page ID.", "deleteOneNotePageAction", async (session, data) => {
    if (!APP_CONFIG.ONENOTE_PUBLISHING_ENABLED) {
      if (!session.user?.email) throw new Error("Unauthorized");
      await deleteWeeklyTranscriptSummaryById(session.user.email, data.pageId);
      return {};
    }
    await deleteOneNotePage(session.accessToken, data);
    return {};
  }) as Promise<DeleteOneNotePageResult>;
}

export async function updateOneNotePageTitleAction(input: UpdateOneNotePageTitleInput): Promise<UpdateOneNotePageTitleResult> {
  return exec(input, updateOneNotePageTitleSchema, "Invalid page title.", "updateOneNotePageTitleAction", (session, data) =>
    updateOneNotePageTitle(session.accessToken, data).then(() => ({}))) as Promise<UpdateOneNotePageTitleResult>;
}

export async function updateOneNotePageContentAction(input: UpdateOneNotePageContentInput): Promise<UpdateOneNotePageContentResult> {
  return exec(input, updateOneNotePageContentSchema, "Invalid page content.", "updateOneNotePageContentAction", (session, data) =>
    updateOneNotePageContent(session.accessToken, data).then(() => ({}))) as Promise<UpdateOneNotePageContentResult>;
}
