import "server-only";

import { API, APP_CONFIG } from "@/shared/config/constants";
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
  OneNotePermissionError,
  OneNoteNotebookNotFoundInDriveError,
} from "@/features/onenote/server/onenote-errors";
import {
  getOneNoteCacheKey,
  mapOneNoteNotebook,
  throwIfOneNoteForbidden,
} from "@/features/onenote/server/onenote-mappers";
import { resolveNotebookDriveItemId } from "@/features/onenote/server/onenote-notebook-resolver";
import type {
  CreateOneNoteNotebookInput,
  DeleteOneNoteNotebookInput,
  OneNoteNotebook,
  OneNoteNotebookSummary,
  UpdateOneNoteNotebookInput,
} from "@/features/onenote/types";

function findWorkspaceNotebook(
  notebooks: OneNoteNotebookSummary[]
): OneNoteNotebookSummary | undefined {
  return notebooks.find(
    (notebook) =>
      notebook.displayName.trim().toLowerCase() ===
      APP_CONFIG.ONENOTE_NOTEBOOK.toLowerCase()
  );
}

export async function listOneNoteNotebooks(
  accessToken: string
): Promise<OneNoteNotebookSummary[]> {
  const cacheKey = getOneNoteCacheKey("notebooks", accessToken);
  const cachedValue = getCachedOneNoteValue<OneNoteNotebookSummary[]>(cacheKey);
  if (cachedValue) return cachedValue;

  const params = new URLSearchParams({
    "$select": "id,displayName,createdDateTime,lastModifiedDateTime,isDefault,isShared,links",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
    });
    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);
    if (!res.ok) await throwGraphApiFailure("listing OneNote notebooks", res, "list the OneNote notebooks");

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
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: input.displayName }),
  });
  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);
  if (!res.ok) await throwGraphApiFailure(`creating OneNote notebook (${input.displayName})`, res, "create the OneNote notebook");

  const notebook = (await res.json()) as OneNoteNotebook;
  return mapOneNoteNotebook(notebook);
}

export async function getOneNoteNotebook(
  accessToken: string,
  notebookId: string
): Promise<OneNoteNotebookSummary | null> {
  const cacheKey = getOneNoteCacheKey("notebook", accessToken, notebookId);
  const cachedValue = getCachedOneNoteValue<OneNoteNotebookSummary | null>(cacheKey);
  if (cachedValue) return cachedValue;

  const params = new URLSearchParams({
    "$select": "id,displayName,createdDateTime,lastModifiedDateTime,isDefault,isShared,links",
  });
  const url = `${API.GRAPH_BASE_URL}/me/onenote/notebooks/${encodeURIComponent(notebookId)}?${params.toString()}`;

  const promise = (async () => {
    const res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
    });
    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);
    if (res.status === 404) return null;
    if (!res.ok) await throwGraphApiFailure(`loading OneNote notebook (${notebookId})`, res, "load the OneNote notebook");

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
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ displayName: input.displayName }),
  });
  await assertGraphAuth(res);
  throwIfOneNoteForbidden(res);
  if (!res.ok) await throwGraphApiFailure(`updating OneNote notebook (${input.notebookId})`, res, "update the OneNote notebook");

  const notebook = (await res.json()) as OneNoteNotebook;
  return mapOneNoteNotebook(notebook);
}

export async function ensureWorkspaceOneNoteNotebook(
  accessToken: string,
  notebooks?: OneNoteNotebookSummary[]
): Promise<OneNoteNotebookSummary> {
  const availableNotebooks = notebooks ?? (await listOneNoteNotebooks(accessToken));
  const existingNotebook = findWorkspaceNotebook(availableNotebooks);
  if (existingNotebook) return existingNotebook;

  return createOneNoteNotebook(accessToken, { displayName: APP_CONFIG.ONENOTE_NOTEBOOK });
}

export async function deleteOneNoteNotebook(
  accessToken: string,
  input: DeleteOneNoteNotebookInput
): Promise<void> {
  const driveItemId = await resolveNotebookDriveItemId(accessToken, input.notebookId, input.displayName);

  if (!driveItemId) {
    throw new OneNoteNotebookNotFoundInDriveError(
      `Could not find the notebook "${input.displayName}" in OneDrive. Please open OneDrive and delete it from there.`
    );
  }

  const deleteUrl = `${API.GRAPH_BASE_URL}/me/drive/items/${encodeURIComponent(driveItemId)}`;
  const deleteRes = await fetchGraphWithRetry(deleteUrl, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  await assertGraphAuth(deleteRes);
  throwIfOneNoteForbidden(deleteRes);

  if (!deleteRes.ok && deleteRes.status !== 204) {
    await throwGraphApiFailure(`deleting OneNote notebook DriveItem (${driveItemId})`, deleteRes, "delete the OneNote notebook");
  }
}
