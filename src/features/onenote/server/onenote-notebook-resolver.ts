import "server-only";

import { API } from "@/shared/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import { throwIfOneNoteForbidden } from "@/features/onenote/server/onenote-mappers";

export async function resolveNotebookDriveItemId(
  accessToken: string,
  notebookId: string,
  displayName: string
): Promise<string | null> {
  const selectParams = new URLSearchParams({ "$select": "id,name,folder" });
  const encodedName = encodeURIComponent(displayName);

  const candidatePaths = [
    `${API.GRAPH_BASE_URL}/me/drive/root:/Notebooks/${encodedName}:?${selectParams.toString()}`,
    `${API.GRAPH_BASE_URL}/me/drive/root:/Documents/OneNote%20Notebooks/${encodedName}:?${selectParams.toString()}`,
  ];

  for (const pathUrl of candidatePaths) {
    const res = await fetchGraphWithRetry(pathUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
    });

    await assertGraphAuth(res);
    throwIfOneNoteForbidden(res);

    if (res.status === 404) continue;
    if (!res.ok) {
      await logGraphApiFailure(`looking up OneDrive path for notebook "${displayName}" (${notebookId})`, res);
      continue;
    }

    const item = (await res.json()) as { id?: string; folder?: object };
    if (item.id && item.folder !== undefined) return item.id;
  }

  const searchParams = new URLSearchParams({ "$select": "id,name,folder", "$top": "25" });
  const searchUrl = `${API.GRAPH_BASE_URL}/me/drive/root/search(q='${encodedName}')?${searchParams.toString()}`;

  const searchRes = await fetchGraphWithRetry(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    cache: "no-store",
  });

  await assertGraphAuth(searchRes);
  throwIfOneNoteForbidden(searchRes);

  if (!searchRes.ok) {
    await logGraphApiFailure(`fallback search on OneDrive for notebook "${displayName}" (${notebookId})`, searchRes);
    return null;
  }

  const searchData = (await searchRes.json()) as {
    value?: Array<{ id: string; name: string; folder?: object }>;
  };

  const match = (searchData.value ?? []).find(
    (item) => item.folder !== undefined && item.name.trim().toLowerCase() === displayName.trim().toLowerCase()
  );

  return match?.id ?? null;
}
