import "server-only";

import { API, APP_CONFIG } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
  throwGraphApiFailure,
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
    webUrl: section.links?.oneNoteWebUrl?.href ?? null,
    clientUrl: section.links?.oneNoteClientUrl?.href ?? null,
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
      await throwGraphApiFailure("listing OneNote notebooks", res, "list the OneNote notebooks");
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
    await throwGraphApiFailure(
      `creating OneNote notebook (${input.displayName})`,
      res,
      "create the OneNote notebook"
    );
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
      await throwGraphApiFailure(
        `loading OneNote notebook (${notebookId})`,
        res,
        "load the OneNote notebook"
      );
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
    await throwGraphApiFailure(
      `updating OneNote notebook (${input.notebookId})`,
      res,
      "update the OneNote notebook"
    );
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
    "$select": "id,displayName,createdDateTime,lastModifiedDateTime,links",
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
      await throwGraphApiFailure(
        `listing OneNote sections (${notebookId})`,
        res,
        "list the OneNote sections"
      );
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
      await throwGraphApiFailure(
        `listing OneNote pages (${sectionId})`,
        res,
        "list the OneNote pages"
      );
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
    await throwGraphApiFailure(
      `loading OneNote page metadata (${pageId})`,
      metadataRes,
      "load the OneNote page metadata"
    );
  }

  if (!contentRes.ok) {
    await throwGraphApiFailure(
      `loading OneNote page content (${pageId})`,
      contentRes,
      "load the OneNote page content"
    );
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
    await throwGraphApiFailure(
      `creating OneNote section (${input.displayName})`,
      res,
      "create the OneNote section"
    );
  }

  const section = (await res.json()) as OneNoteSection;
  return mapOneNoteSection(section);
}

/**
 * Clears all pages inside a OneNote section.
 *
 * NOTE: The Microsoft Graph API does NOT support deleting sections
 * (DELETE /me/onenote/sections/{id} returns 405). Only the individual
 * pages inside can be deleted programmatically. The section tab itself
 * must be removed manually inside OneNote.
 */
export async function deleteOneNoteSection(
  accessToken: string,
  input: DeleteOneNoteSectionInput
): Promise<number> {
  const pages = await listOneNotePagesForSection(accessToken, input.sectionId);

  await Promise.all(
    pages.map((page) =>
      deleteOneNotePage(accessToken, {
        pageId: page.id,
      })
    )
  );

  return pages.length;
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
    await throwGraphApiFailure(
      `creating OneNote page (${input.title})`,
      res,
      "create the OneNote page"
    );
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
    await throwGraphApiFailure(
      `deleting OneNote page (${input.pageId})`,
      res,
      "delete the OneNote page"
    );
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

/**
 * Deletes a OneNote notebook by deleting its underlying OneDrive DriveItem.
 *
 * The Microsoft Graph API does NOT expose a DELETE endpoint for OneNote
 * notebooks (DELETE /me/onenote/notebooks/{id} → 405 Method Not Allowed).
 * OneNote notebooks are stored as folders in OneDrive, so we:
 *   1. Search the user's Drive for an item matching the notebook display name.
 *   2. Delete the DriveItem via the Drive API (moves to Recycle Bin).
 *
 * Required permission: Files.ReadWrite (delegated) in addition to Notes.ReadWrite.
 */
export async function deleteOneNoteNotebook(
  accessToken: string,
  input: DeleteOneNoteNotebookInput
): Promise<void> {
  // Step 1 – Resolve the notebook's OneDrive DriveItem ID by its display name.
  const driveItemId = await resolveNotebookDriveItemId(
    accessToken,
    input.notebookId,
    input.displayName
  );

  if (!driveItemId) {
    throw new OneNoteNotebookNotFoundInDriveError(
      `Could not find the notebook "${input.displayName}" in OneDrive. ` +
        "Please open OneDrive and delete it from there."
    );
  }

  // Step 2 – Delete the DriveItem (moves to Recycle Bin).
  const deleteUrl = `${API.GRAPH_BASE_URL}/me/drive/items/${encodeURIComponent(driveItemId)}`;

  const deleteRes = await fetchGraphWithRetry(deleteUrl, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  await assertGraphAuth(deleteRes);
  throwIfOneNoteForbidden(deleteRes);

  // 204 No Content is the expected success response for DriveItem DELETE.
  if (!deleteRes.ok && deleteRes.status !== 204) {
    await throwGraphApiFailure(
      `deleting OneNote notebook DriveItem (${driveItemId})`,
      deleteRes,
      "delete the OneNote notebook"
    );
  }
}

/**
 * Error thrown when the notebook cannot be located as a OneDrive DriveItem.
 * Callers should surface this to the user with instructions to delete manually.
 */
export class OneNoteNotebookNotFoundInDriveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OneNoteNotebookNotFoundInDriveError";
  }
}

/**
 * Attempts to resolve a notebook's OneDrive DriveItem ID.
 *
 * OneNote notebooks are stored as folders inside OneDrive. We use direct
 * path-based lookups (Graph API best practice) rather than search, because:
 *   - Path lookups are O(1) and always up-to-date (no indexing delay).
 *   - Search can miss items that haven't been indexed yet.
 *
 * Paths tried in order of likelihood (covers personal, work/school, and legacy setups):
 *   1. /me/drive/root:/Notebooks/{name}            → default for most accounts
 *   2. /me/drive/root:/Documents/OneNote Notebooks/{name} → legacy location
 *   3. /me/drive/root/search(q='{name}')           → last-resort broad search
 *
 * Returns the driveItem `id` string, or `null` if not found.
 */
async function resolveNotebookDriveItemId(
  accessToken: string,
  notebookId: string,
  displayName: string
): Promise<string | null> {
  const selectParams = new URLSearchParams({ "$select": "id,name,folder" });
  const encodedName = encodeURIComponent(displayName);

  // Well-known paths where OneNote stores notebooks in OneDrive.
  const candidatePaths = [
    `${API.GRAPH_BASE_URL}/me/drive/root:/Notebooks/${encodedName}:?${selectParams.toString()}`,
    `${API.GRAPH_BASE_URL}/me/drive/root:/Documents/OneNote%20Notebooks/${encodedName}:?${selectParams.toString()}`,
  ];

  for (const pathUrl of candidatePaths) {
    const res = await fetchGraphWithRetry(pathUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (res.status === 404) {
      // Not in this path — try the next candidate.
      continue;
    }

    if (!res.ok) {
      // Unexpected error — log but keep trying other paths.
      await logGraphApiFailure(
        `looking up OneDrive path for notebook "${displayName}" (${notebookId})`,
        res
      );
      continue;
    }

    const item = (await res.json()) as { id?: string; folder?: object };

    // Confirm it is a folder (notebooks are stored as folder DriveItems).
    if (item.id && item.folder !== undefined) {
      return item.id;
    }
  }

  // Last resort: broad drive search (may be delayed due to indexing).
  const searchParams = new URLSearchParams({ "$select": "id,name,folder", "$top": "25" });
  const searchUrl = `${API.GRAPH_BASE_URL}/me/drive/root/search(q='${encodedName}')?${searchParams.toString()}`;

  const searchRes = await fetchGraphWithRetry(searchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  await assertGraphAuth(searchRes);
  throwIfOneNoteForbidden(searchRes);

  if (!searchRes.ok) {
    await logGraphApiFailure(
      `fallback search on OneDrive for notebook "${displayName}" (${notebookId})`,
      searchRes
    );
    return null;
  }

  const searchData = (await searchRes.json()) as {
    value?: Array<{ id: string; name: string; folder?: object }>;
  };

  const match = (searchData.value ?? []).find(
    (item) =>
      item.folder !== undefined &&
      item.name.trim().toLowerCase() === displayName.trim().toLowerCase()
  );

  return match?.id ?? null;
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
    await throwGraphApiFailure(
      `updating OneNote page title (${input.pageId})`,
      res,
      "update the OneNote page title"
    );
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
    await throwGraphApiFailure(
      `updating OneNote page content (${input.pageId})`,
      res,
      "update the OneNote page content"
    );
  }
}
