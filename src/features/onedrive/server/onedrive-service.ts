import "server-only";

import { API, APP_CONFIG } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import type { OneDriveDriveItem } from "@/features/onedrive/types";

async function fetchOneDrive(url: string, accessToken: string, options?: RequestInit): Promise<Response> {
  return fetchGraphWithRetry(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options?.headers as Record<string, string>),
    },
  });
}

async function safeFetchOneDrive(url: string, accessToken: string): Promise<Response | null> {
  try {
    return await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error", networkError);
    return null;
  }
}

export async function ensureOneDriveFolder(
  accessToken: string,
  folderName: string
): Promise<OneDriveDriveItem> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root/children`;

  const res = await fetchOneDrive(url, accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: folderName, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }),
  });

  if (res.ok) return res.json();

  if (res.status === 409) {
    const getRes = await fetchOneDrive(`${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}`, accessToken);
    if (getRes.ok) return getRes.json();
  }

  await assertGraphAuth(res);
  await logGraphApiFailure(`ensuring OneDrive folder (${folderName})`, res);
  throw new Error(`Failed to ensure OneDrive folder: ${folderName}`);
}

export async function listOneDriveRootFolders(
  accessToken: string
): Promise<OneDriveDriveItem[]> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root/children?$select=id,name,lastModifiedDateTime,size,webUrl,folder`;

  const res = await safeFetchOneDrive(url, accessToken);
  if (!res) return [];

  await assertGraphAuth(res);
  if (!res.ok) { await logGraphApiFailure("listing OneDrive root folders", res); return []; }

  const data = (await res.json()) as { value?: OneDriveDriveItem[] };
  return (data.value ?? []).filter((item) => Boolean(item.folder));
}

export async function listOneDriveFiles(
  accessToken: string,
  folderName: string = APP_CONFIG.TRANSCRIPTS_FOLDER
): Promise<OneDriveDriveItem[]> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}:/children`;

  const res = await safeFetchOneDrive(url, accessToken);
  if (!res) return [];

  await assertGraphAuth(res);
  if (!res.ok) { if (res.status === 404) return []; await logGraphApiFailure(`listing OneDrive files in (${folderName})`, res); return []; }

  const data = (await res.json()) as { value?: OneDriveDriveItem[] };
  return data.value ?? [];
}

export async function getOneDriveFileContent(
  accessToken: string,
  itemId: string
): Promise<string> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}/content`;

  const res = await safeFetchOneDrive(url, accessToken);
  if (!res) return "";

  await assertGraphAuth(res);
  if (!res.ok) { await logGraphApiFailure(`fetching OneDrive file content (${itemId})`, res); return ""; }

  return res.text();
}

export async function uploadOneDriveFile(
  accessToken: string,
  folderName: string,
  fileName: string,
  content: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}/${encodeURIComponent(fileName)}:/content`;

  let res: Response;
  try {
    res = await fetchOneDrive(url, accessToken, {
      method: "PUT",
      headers: { "Content-Type": "text/markdown" },
      body: content,
    });
  } catch (networkError) {
    logErrorTrace(`Network error uploading file (${fileName})`, networkError);
    throw networkError;
  }

  await assertGraphAuth(res);
  if (!res.ok) { await logGraphApiFailure(`uploading file (${fileName}) to OneDrive`, res); throw new Error(`Upload failed for ${fileName}: HTTP ${res.status}`); }
}

export async function updateOneDriveFileContent(
  accessToken: string,
  itemId: string,
  content: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}/content`;

  let res: Response;
  try {
    res = await fetchOneDrive(url, accessToken, {
      method: "PUT",
      headers: { "Content-Type": "text/markdown" },
      body: content,
    });
  } catch (networkError) {
    logErrorTrace(`Network error updating OneDrive file (${itemId})`, networkError);
    throw networkError;
  }

  await assertGraphAuth(res);
  if (!res.ok) { await logGraphApiFailure(`updating OneDrive file (${itemId})`, res); throw new Error(`Update failed for ${itemId}: HTTP ${res.status}`); }
}

export async function deleteOneDriveItem(
  accessToken: string,
  itemId: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}`;

  const res = await fetchOneDrive(url, accessToken, { method: "DELETE" });
  if (!res.ok && res.status !== 404) { await logGraphApiFailure(`deleting OneDrive item (${itemId})`, res); throw new Error(`Failed to delete OneDrive item: ${itemId}`); }
}

export async function renameOneDriveItem(
  accessToken: string,
  itemId: string,
  newName: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}`;

  const res = await fetchOneDrive(url, accessToken, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: newName }),
  });

  if (!res.ok) { await logGraphApiFailure(`renaming OneDrive item (${itemId}) to (${newName})`, res); throw new Error(`Failed to rename OneDrive item: ${itemId}`); }
}
