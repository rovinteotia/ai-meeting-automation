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
import {
  getOneNoteCacheKey,
  mapOneNoteNotebook,
  throwIfOneNoteForbidden,
} from "@/features/onenote/server/onenote-mappers";
import type {
  CreateOneNoteNotebookInput,
  DeleteOneNoteNotebookInput,
  OneNoteNotebook,
  OneNoteNotebookSummary,
  UpdateOneNoteNotebookInput,
} from "@/features/onenote/types";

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
