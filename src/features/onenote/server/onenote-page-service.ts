import "server-only";

import { API } from "@/shared/config/constants";
import { assertGraphAuth, fetchGraphWithRetry } from "@/server/clients/graph-client";
import { mapOneNotePage, throwIfOneNoteForbidden } from "@/features/onenote/server/onenote-mappers";
import {
  trimDuplicatedTitleFromContent,
  extractPlainTextFromOneNoteHtml,
  buildSimpleOneNotePageHtml,
  buildOneNoteBodyHtmlFromPlainText,
} from "@/features/onenote/lib/onenote-parser";
import type {
  CreateOneNotePageInput,
  DeleteOneNotePageInput,
  OneNotePage,
  OneNotePageContent,
  OneNotePageSummary,
  UpdateOneNotePageContentInput,
  UpdateOneNotePageTitleInput,
} from "@/features/onenote/types";
import {
  assertOneNoteResponse,
  getCachedOrFetch,
  oneNoteGetInit,
} from "@/features/onenote/server/onenote-page-service-helpers";

export async function listOneNotePagesForSection(
  accessToken: string,
  sectionId: string
): Promise<OneNotePageSummary[]> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/sections/${encodeURIComponent(sectionId)}/pages?$top=100&$select=id,title,createdDateTime,lastModifiedDateTime,links`;

  return getCachedOrFetch("pages", accessToken, sectionId, async () => {
    const res = await fetchGraphWithRetry(url, oneNoteGetInit(accessToken, "application/json"));
    await assertOneNoteResponse(res, `listing OneNote pages (${sectionId})`, "list the OneNote pages");
    const data = (await res.json()) as { value?: OneNotePage[] };
    return (data.value ?? []).map(mapOneNotePage).sort((left, right) => left.title.localeCompare(right.title));
  });
}

export async function getOneNotePageContent(
  accessToken: string,
  pageId: string
): Promise<OneNotePageContent | null> {
  const metadataUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}?$select=id,title,createdDateTime,lastModifiedDateTime,links`;
  const contentUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}/content`;

  return getCachedOrFetch("page-content", accessToken, pageId, async () => {
    const [metadataRes, contentRes] = await Promise.all([
      fetchGraphWithRetry(metadataUrl, oneNoteGetInit(accessToken, "application/json")),
      fetchGraphWithRetry(contentUrl, oneNoteGetInit(accessToken, "text/html, application/xhtml+xml")),
    ]);

    await assertGraphAuth(metadataRes);
    await assertGraphAuth(contentRes);
    throwIfOneNoteForbidden(metadataRes);
    throwIfOneNoteForbidden(contentRes);

    if (metadataRes.status === 404 || contentRes.status === 404) return null;

    await assertOneNoteResponse(metadataRes, `loading OneNote page metadata (${pageId})`, "load the OneNote page metadata");
    await assertOneNoteResponse(contentRes, `loading OneNote page content (${pageId})`, "load the OneNote page content");

    const [page, html] = await Promise.all([
      metadataRes.json() as Promise<OneNotePage>,
      contentRes.text(),
    ]);
    const summary = mapOneNotePage(page);

    return {
      ...summary,
      contentText: trimDuplicatedTitleFromContent(
        extractPlainTextFromOneNoteHtml(html),
        summary.title
      ),
    };
  });
}

export async function createOneNotePage(
  accessToken: string,
  input: CreateOneNotePageInput
): Promise<OneNotePageSummary> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/sections/${encodeURIComponent(input.sectionId)}/pages`;
  const res = await fetchGraphWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/xhtml+xml",
    },
    body: input.htmlContent || buildSimpleOneNotePageHtml(input.title),
  });

  await assertOneNoteResponse(res, `creating OneNote page (${input.title})`, "create the OneNote page");
  const page = (await res.json()) as OneNotePage;
  return mapOneNotePage(page);
}

export async function deleteOneNotePage(
  accessToken: string,
  input: DeleteOneNotePageInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(input.pageId)}`;
  const res = await fetchGraphWithRetry(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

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
