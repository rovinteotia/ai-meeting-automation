import "server-only";

import { API } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  throwGraphApiFailure,
} from "@/server/clients/graph-client";
import {
  cacheOneNoteValue,
  getCachedOneNoteValue,
  invalidateOneNoteCache,
} from "@/features/onenote/server/onenote-runtime-cache";
import {
  getOneNoteCacheKey,
  mapOneNoteSection,
  throwIfOneNoteForbidden,
} from "@/features/onenote/server/onenote-mappers";
import { listOneNotePagesForSection } from "@/features/onenote/server/onenote-page-service";
import type {
  CreateOneNoteSectionInput,
  DeleteOneNoteSectionInput,
  OneNoteSection,
  OneNoteSectionSummary,
} from "@/features/onenote/types";

/**
 * OneNote section names cannot contain: ? * \ / : < > | & # " ' % ~
 * Replace any invalid characters with a dash, collapse runs, and
 * strip leading/trailing dashes and non-word characters.
 */
export function sanitizeOneNoteSectionName(name: string): string {
  return name
    .replace(/[?*\\/:< >|&#'"%~!]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .trim()
    || "Untitled Section";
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

  if (res.status === 409) {
    const existingSections = await listOneNoteSections(accessToken, input.notebookId);
    const sanitizedInput = sanitizeOneNoteSectionName(input.displayName).toLowerCase();
    const existingSection = existingSections.find(
      (s) => sanitizeOneNoteSectionName(s.displayName).toLowerCase() === sanitizedInput
    );
    if (existingSection) {
      return existingSection;
    }
  }

  if (!res.ok) {
    await throwGraphApiFailure(
      `creating OneNote section (${input.displayName})`,
      res,
      "create the OneNote section"
    );
  }

  const section = (await res.json()) as OneNoteSection;
  const result = mapOneNoteSection(section);

  invalidateOneNoteCache(getOneNoteCacheKey("sections", accessToken, input.notebookId));

  return result;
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
      deleteOneNoteSectionPage(accessToken, page.id)
    )
  );

  return pages.length;
}

/** Internal helper — deletes a single page during section clear. */
async function deleteOneNoteSectionPage(
  accessToken: string,
  pageId: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}`;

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
      `deleting OneNote page (${pageId})`,
      res,
      "delete the OneNote page"
    );
  }
}
