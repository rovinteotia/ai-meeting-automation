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
} from "@/features/onenote/server/onenote.runtime-cache";
import { OneNotePermissionError } from "@/features/onenote/server/onenote.errors";
import type {
  CreateOneNoteNotebookInput,
  CreateOneNotePageInput,
  CreateOneNoteSectionInput,
  OneNoteNotebook,
  OneNoteNotebookSummary,
  OneNotePage,
  OneNotePageSummary,
  OneNoteSection,
  OneNoteSectionSummary,
} from "@/features/onenote/types/onenote.types";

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
