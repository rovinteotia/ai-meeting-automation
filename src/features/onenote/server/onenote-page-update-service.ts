import "server-only";

import { API } from "@/shared/config/constants";
import { fetchGraphWithRetry } from "@/server/clients/graph-client";
import { buildOneNoteBodyHtmlFromPlainText } from "@/features/onenote/lib/onenote-parser";
import { assertOneNoteResponse } from "@/features/onenote/server/onenote-page-service-helpers";
import type {
  DeleteOneNotePageInput,
  UpdateOneNotePageContentInput,
  UpdateOneNotePageTitleInput,
} from "@/features/onenote/types";

export async function deleteOneNotePage(
  accessToken: string,
  input: DeleteOneNotePageInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(input.pageId)}`;
  const res = await fetchGraphWithRetry(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 404) {
    return; // Already deleted
  }

  await assertOneNoteResponse(res, `deleting OneNote page (${input.pageId})`, "delete the OneNote page");
}

export async function updateOneNotePageTitle(
  accessToken: string,
  input: UpdateOneNotePageTitleInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(input.pageId)}/content`;
  const res = await fetchGraphWithRetry(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      { target: "title", action: "replace", content: input.title },
    ]),
  });

  await assertOneNoteResponse(res, `updating OneNote page title (${input.pageId})`, "update the OneNote page title");
}

export async function updateOneNotePageContent(
  accessToken: string,
  input: UpdateOneNotePageContentInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(input.pageId)}/content`;
  const res = await fetchGraphWithRetry(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      { target: "body", action: "replace", content: buildOneNoteBodyHtmlFromPlainText(input.content) },
    ]),
  });

  await assertOneNoteResponse(res, `updating OneNote page content (${input.pageId})`, "update the OneNote page content");
}

export async function updateOneNotePageHtmlContent(
  accessToken: string,
  input: UpdateOneNotePageContentInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(input.pageId)}/content`;
  const res = await fetchGraphWithRetry(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      { target: "body", action: "replace", content: input.content },
    ]),
  });

  await assertOneNoteResponse(res, `updating OneNote HTML page content (${input.pageId})`, "update the OneNote page content");
}
