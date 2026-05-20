import "server-only";

import { API, APP_CONFIG } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import {
  cacheOneNoteValue,
  getCachedOneNoteValue,
} from "@/features/onenote/server/onenote-runtime-cache";
import { OneNotePermissionError } from "@/features/onenote/server/onenote-errors";
import type {
  CreateOneNoteNotebookInput,
  DeleteOneNoteNotebookInput,
  DeleteOneNotePageInput,
  DeleteOneNoteSectionInput,
  CreateOneNotePageInput,
  CreateOneNoteSectionInput,
  OneNoteNotebook,
  OneNoteNotebookSummary,
  OneNotePageContent,
  OneNotePage,
  OneNotePageSummary,
  OneNoteSection,
  OneNoteSectionSummary,
  UpdateOneNoteNotebookInput,
  UpdateOneNotePageContentInput,
  UpdateOneNotePageTitleInput,
} from "@/features/onenote/types";

function throwIfOneNoteForbidden(res: Response): void {
  if (res.status === 403) {
    throw new OneNotePermissionError(
      "OneNote access was denied. Please sign out and sign back in so the new Notes.ReadWrite scope is included in your session."
    );
  }
}

function mapOneNoteNotebook(notebook: OneNoteNotebook): OneNoteNotebookSummary {
  return {
    id: notebook.id,
    displayName: notebook.displayName,
    webUrl: notebook.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: notebook.links?.oneNoteClientUrl?.href ?? null,
    createdDateTime: notebook.createdDateTime ?? null,
    lastModifiedDateTime: notebook.lastModifiedDateTime ?? null,
    isDefault: notebook.isDefault ?? false,
    isShared: notebook.isShared ?? false,
    sectionCount: notebook.sections?.length ?? null,
  };
}

function findWorkspaceNotebook(
  notebooks: OneNoteNotebookSummary[]
): OneNoteNotebookSummary | undefined {
  return notebooks.find(
    (notebook) =>
      notebook.displayName.trim().toLowerCase() ===
      APP_CONFIG.ONENOTE_NOTEBOOK.toLowerCase()
  );
}

function mapOneNoteSection(section: OneNoteSection): OneNoteSectionSummary {
  return {
    id: section.id,
    displayName: section.displayName?.trim() || "Untitled section",
    createdDateTime: section.createdDateTime ?? null,
    lastModifiedDateTime: section.lastModifiedDateTime ?? null,
  };
}

function mapOneNotePage(page: OneNotePage): OneNotePageSummary {
  return {
    id: page.id,
    title: page.title?.trim() || "Untitled page",
    webUrl: page.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: page.links?.oneNoteClientUrl?.href ?? null,
    createdDateTime: page.createdDateTime ?? null,
    lastModifiedDateTime: page.lastModifiedDateTime ?? null,
  };
}

function decodeHtmlEntities(value: string): string {
  return value
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replace(/&#(\d+);/g, (_match, code) => {
      const parsed = Number.parseInt(code, 10);
      return Number.isNaN(parsed) ? "" : String.fromCodePoint(parsed);
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => {
      const parsed = Number.parseInt(code, 16);
      return Number.isNaN(parsed) ? "" : String.fromCodePoint(parsed);
    });
}

function extractPlainTextFromOneNoteHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<head[\s\S]*?<\/head>/gi, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<(br|hr)\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|section|article|li|ul|ol|h1|h2|h3|h4|h5|h6|tr)>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "- ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
  );
}

function trimDuplicatedTitleFromContent(content: string, title: string): string {
  if (!content) {
    return content;
  }

  const normalizedTitle = title.trim().toLocaleLowerCase();
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return "";
  }

  if (lines[0].toLocaleLowerCase() === normalizedTitle) {
    return lines.slice(1).join("\n").trim();
  }

  return content;
}

function buildSimpleOneNotePageHtml(title: string): string {
  const safeTitle = title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
  const createdAt = new Date().toISOString();

  return [
    "<!DOCTYPE html>",
    "<html>",
    "<head>",
    `  <title>${safeTitle}</title>`,
    `  <meta name="created" content="${createdAt}" />`,
    "</head>",
    "<body>",
    `  <h1>${safeTitle}</h1>`,
    "  <p>New page created from Workspace.AI.</p>",
    "</body>",
    "</html>",
  ].join("\n");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildOneNoteBodyHtmlFromPlainText(content: string): string {
  const normalizedContent = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!normalizedContent.trim()) {
    return "<div><p><br /></p></div>";
  }

  const paragraphs = normalizedContent
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => escapeHtml(line.trim()))
        .join("<br />");

      return `<p>${lines || "<br />"}</p>`;
    })
    .join("");

  return `<div>${paragraphs}</div>`;
}

function getOneNoteCacheKey(
  scope: "notebooks" | "notebook" | "sections" | "pages",
  accessToken: string,
  entityId?: string
): string {
  return [scope, accessToken, entityId ?? "all"].join(":");
}

export async function listOneNoteNotebooks(
  accessToken: string
): Promise<OneNoteNotebookSummary[]> {
  const cacheKey = getOneNoteCacheKey("notebooks", accessToken);
  const cachedValue = getCachedOneNoteValue<OneNoteNotebookSummary[]>(cacheKey);

  if (cachedValue) {
    return cachedValue;
  }

  const params = new URLSearchParams({
    "$select":
      "id,displayName,createdDateTime,lastModifiedDateTime,isDefault,isShared,links",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (!res.ok) {
      await logGraphApiFailure("listing OneNote notebooks", res);
      throw new Error(`Failed to list OneNote notebooks: HTTP ${res.status}`);
    }

    const data = (await res.json()) as { value?: OneNoteNotebook[] };

    return (data.value ?? [])
      .map(mapOneNoteNotebook)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));
  })();

  return cacheOneNoteValue(cacheKey, promise);
}

export async function createOneNoteNotebook(
  accessToken: string,
  input: CreateOneNoteNotebookInput
): Promise<OneNoteNotebookSummary> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks`;

  const res = await fetchGraphWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      displayName: input.displayName,
    }),
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`creating OneNote notebook (${input.displayName})`, res);
    throw new Error(`Failed to create OneNote notebook: HTTP ${res.status}`);
  }

  const notebook = (await res.json()) as OneNoteNotebook;
  return mapOneNoteNotebook(notebook);
}

export async function getOneNoteNotebook(
  accessToken: string,
  notebookId: string
): Promise<OneNoteNotebookSummary | null> {
  const cacheKey = getOneNoteCacheKey("notebook", accessToken, notebookId);
  const cachedValue = getCachedOneNoteValue<OneNoteNotebookSummary | null>(cacheKey);

  if (cachedValue) {
    return cachedValue;
  }

  const params = new URLSearchParams({
    "$select":
      "id,displayName,createdDateTime,lastModifiedDateTime,isDefault,isShared,links",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(notebookId)}?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (res.status === 404) {
      return null;
    }

    if (!res.ok) {
      await logGraphApiFailure(`loading OneNote notebook (${notebookId})`, res);
      throw new Error(`Failed to load OneNote notebook: HTTP ${res.status}`);
    }

    const notebook = (await res.json()) as OneNoteNotebook;
    return mapOneNoteNotebook(notebook);
  })();

  return cacheOneNoteValue(cacheKey, promise);
}

export async function updateOneNoteNotebook(
  accessToken: string,
  input: UpdateOneNoteNotebookInput
): Promise<OneNoteNotebookSummary> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(input.notebookId)}`;

  const res = await fetchGraphWithRetry(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      displayName: input.displayName,
    }),
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`updating OneNote notebook (${input.notebookId})`, res);
    throw new Error(`Failed to update OneNote notebook: HTTP ${res.status}`);
  }

  const notebook = (await res.json()) as OneNoteNotebook;
  return mapOneNoteNotebook(notebook);
}

export async function listOneNoteSections(
  accessToken: string,
  notebookId: string
): Promise<OneNoteSectionSummary[]> {
  const cacheKey = getOneNoteCacheKey("sections", accessToken, notebookId);
  const cachedValue = getCachedOneNoteValue<OneNoteSectionSummary[]>(cacheKey);

  if (cachedValue) {
    return cachedValue;
  }

  const params = new URLSearchParams({
    "$select": "id,displayName,createdDateTime,lastModifiedDateTime",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(notebookId)}/sections?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (!res.ok) {
      await logGraphApiFailure(`listing OneNote sections (${notebookId})`, res);
      throw new Error(`Failed to list OneNote sections: HTTP ${res.status}`);
    }

    const data = (await res.json()) as { value?: OneNoteSection[] };

    return (data.value ?? [])
      .map(mapOneNoteSection)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));
  })();

  return cacheOneNoteValue(cacheKey, promise);
}

export async function listOneNotePagesForSection(
  accessToken: string,
  sectionId: string
): Promise<OneNotePageSummary[]> {
  const cacheKey = getOneNoteCacheKey("pages", accessToken, sectionId);
  const cachedValue = getCachedOneNoteValue<OneNotePageSummary[]>(cacheKey);

  if (cachedValue) {
    return cachedValue;
  }

  const params = new URLSearchParams({
    "$top": "100",
    "$select": "id,title,createdDateTime,lastModifiedDateTime,links",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/sections/${encodeURIComponent(sectionId)}/pages?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (!res.ok) {
      await logGraphApiFailure(`listing OneNote pages (${sectionId})`, res);
      throw new Error(`Failed to list OneNote pages: HTTP ${res.status}`);
    }

    const data = (await res.json()) as { value?: OneNotePage[] };

    return (data.value ?? [])
      .map(mapOneNotePage)
      .sort((left, right) => left.title.localeCompare(right.title));
  })();

  return cacheOneNoteValue(cacheKey, promise);
}

export async function getOneNotePageContent(
  accessToken: string,
  pageId: string
): Promise<OneNotePageContent | null> {
  const metadataParams = new URLSearchParams({
    "$select": "id,title,createdDateTime,lastModifiedDateTime,links",
  });
  const metadataUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}?${metadataParams.toString()}`;
  const contentUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}/content`;

  const [metadataRes, contentRes] = await Promise.all([
    fetchGraphWithRetry(metadataUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    }),
    fetchGraphWithRetry(contentUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "text/html, application/xhtml+xml",
      },
      cache: "no-store",
    }),
  ]);

  await assertGraphAuth(metadataRes);
  await assertGraphAuth(contentRes);
  throwIfOneNoteForbidden(metadataRes);
  throwIfOneNoteForbidden(contentRes);

  if (metadataRes.status === 404 || contentRes.status === 404) {
    return null;
  }

  if (!metadataRes.ok) {
    await logGraphApiFailure(`loading OneNote page metadata (${pageId})`, metadataRes);
    throw new Error(`Failed to load OneNote page metadata: HTTP ${metadataRes.status}`);
  }

  if (!contentRes.ok) {
    await logGraphApiFailure(`loading OneNote page content (${pageId})`, contentRes);
    throw new Error(`Failed to load OneNote page content: HTTP ${contentRes.status}`);
  }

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
}

export async function createOneNoteSection(
  accessToken: string,
  input: CreateOneNoteSectionInput
): Promise<OneNoteSectionSummary> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(input.notebookId)}/sections`;

  const res = await fetchGraphWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      displayName: input.displayName,
    }),
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`creating OneNote section (${input.displayName})`, res);
    throw new Error(`Failed to create OneNote section: HTTP ${res.status}`);
  }

  const section = (await res.json()) as OneNoteSection;
  return mapOneNoteSection(section);
}

export async function deleteOneNoteSection(
  accessToken: string,
  input: DeleteOneNoteSectionInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/sections/${encodeURIComponent(input.sectionId)}`;

  const res = await fetchGraphWithRetry(url, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`deleting OneNote section (${input.sectionId})`, res);
    throw new Error(`Failed to delete OneNote section: HTTP ${res.status}`);
  }
}

export async function createOneNotePage(
  accessToken: string,
  input: CreateOneNotePageInput
): Promise<OneNotePageSummary> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/sections/${encodeURIComponent(input.sectionId)}/pages`;
  const html = buildSimpleOneNotePageHtml(input.title);

  const res = await fetchGraphWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/xhtml+xml",
    },
    body: html,
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`creating OneNote page (${input.title})`, res);
    throw new Error(`Failed to create OneNote page: HTTP ${res.status}`);
  }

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
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`deleting OneNote page (${input.pageId})`, res);
    throw new Error(`Failed to delete OneNote page: HTTP ${res.status}`);
  }
}

export async function ensureWorkspaceOneNoteNotebook(
  accessToken: string,
  notebooks?: OneNoteNotebookSummary[]
): Promise<OneNoteNotebookSummary> {
  const availableNotebooks = notebooks ?? (await listOneNoteNotebooks(accessToken));
  const existingNotebook = findWorkspaceNotebook(availableNotebooks);

  if (existingNotebook) {
    return existingNotebook;
  }

  return createOneNoteNotebook(accessToken, {
    displayName: APP_CONFIG.ONENOTE_NOTEBOOK,
  });
}

export async function deleteOneNoteNotebook(
  accessToken: string,
  input: DeleteOneNoteNotebookInput
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(input.notebookId)}`;

  const res = await fetchGraphWithRetry(url, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`deleting OneNote notebook (${input.notebookId})`, res);
    throw new Error(`Failed to delete OneNote notebook: HTTP ${res.status}`);
  }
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
      {
        target: "title",
        action: "replace",
        content: input.title,
      },
    ]),
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`updating OneNote page title (${input.pageId})`, res);
    throw new Error(`Failed to update OneNote page title: HTTP ${res.status}`);
  }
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
      {
        target: "body",
        action: "replace",
        content: buildOneNoteBodyHtmlFromPlainText(input.content),
      },
    ]),
  });

  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);

  if (!res.ok) {
    await logGraphApiFailure(`updating OneNote page content (${input.pageId})`, res);
    throw new Error(`Failed to update OneNote page content: HTTP ${res.status}`);
  }
}
