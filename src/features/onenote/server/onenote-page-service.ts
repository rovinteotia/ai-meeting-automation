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
} from "@/features/onenote/server/onenote-runtime-cache";
import {
  getOneNoteCacheKey,
  mapOneNotePage,
  throwIfOneNoteForbidden,
} from "@/features/onenote/server/onenote-mappers";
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
  const cacheKey = getOneNoteCacheKey("page-content", accessToken, pageId);
  const cachedValue = getCachedOneNoteValue<OneNotePageContent | null>(cacheKey);

  if (cachedValue) {
    return cachedValue;
  }

  const metadataParams = new URLSearchParams({
    "$select": "id,title,createdDateTime,lastModifiedDateTime,links",
  });
  const metadataUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}?${metadataParams.toString()}`;
  const contentUrl = `${API.GRAPH_BASE_URL}/me/onenote/pages/${encodeURIComponent(pageId)}/content`;

  const promise = (async () => {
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
  })();

  return cacheOneNoteValue(cacheKey, promise);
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
