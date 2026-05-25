import "server-only";

import { API, APP_CONFIG } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import type { OneDriveDriveItem } from "@/features/onedrive/types";

/**
 * Ensures a folder exists in the OneDrive root.
 * If it doesn't exist, it creates it.
 *
 * @param accessToken - A valid Azure AD access token
 * @param folderName  - The name of the folder to ensure
 * @returns The drive item object for the folder
 */
export async function ensureOneDriveFolder(
  accessToken: string,
  folderName: string
): Promise<OneDriveDriveItem> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root/children`;

  // First, try to create it. If it exists, Graph returns 409 or we can use conflictBehavior
  const res = await fetchGraphWithRetry(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      folder: {},
      "@microsoft.graph.conflictBehavior": "fail",
    }),
  });

  if (res.ok) {
    return res.json();
  }

  // If 409, it already exists. Fetch and return it.
  if (res.status === 409) {
    const getRes = await fetchGraphWithRetry(`${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (getRes.ok) {
      return getRes.json();
    }
  }

  await assertGraphAuth(res);
  await logGraphApiFailure(`ensuring OneDrive folder (${folderName})`, res);
  throw new Error(`Failed to ensure OneDrive folder: ${folderName}`);
}

/**
 * Retrieves metadata for a specific OneDrive folder.
 *
 * @param accessToken - A valid Azure AD access token
 * @param folderName  - The name of the folder in OneDrive root
 * @returns The drive item object for the folder
 */
export async function getOneDriveFolder(
  accessToken: string,
  folderName: string
): Promise<OneDriveDriveItem | null> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}`;

  const res = await fetchGraphWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.ok) {
    return res.json();
  }

  if (res.status === 404) {
    return null;
  }

  await assertGraphAuth(res);
  return null;
}

/**
 * Retrieves root-level OneDrive folder metadata in one request.
 */
export async function listOneDriveRootFolders(
  accessToken: string
): Promise<OneDriveDriveItem[]> {
  const params = new URLSearchParams({
    "$select": "id,name,lastModifiedDateTime,size,webUrl,folder",
  });
  const url = `${API.GRAPH_BASE_URL}/me/drive/root/children?${params.toString()}`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error listing OneDrive root folders", networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("listing OneDrive root folders", res);
    return [];
  }

  const data = (await res.json()) as { value?: OneDriveDriveItem[] };
  return (data.value ?? []).filter((item) => Boolean(item.folder));
}

/**
 * Lists files and folders in a specific OneDrive directory.
 *
 * @param accessToken - A valid Azure AD access token
 * @param folderName  - The folder in OneDrive root to list (defaults to "Transcripts")
 * @returns An array of drive items (files/folders)
 */
export async function listOneDriveFiles(
  accessToken: string,
  folderName: string = APP_CONFIG.TRANSCRIPTS_FOLDER
): Promise<OneDriveDriveItem[]> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}:/children`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error listing OneDrive files", networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    if (res.status === 404) return [];
    await logGraphApiFailure(`listing OneDrive files in (${folderName})`, res);
    return [];
  }

  const data = (await res.json()) as { value?: OneDriveDriveItem[] };
  return data.value ?? [];
}

/**
 * Fetches the raw content of a specific OneDrive file.
 *
 * @param accessToken - A valid Azure AD access token
 * @param itemId      - The OneDrive item ID
 * @returns The file content as a string
 */
export async function getOneDriveFileContent(
  accessToken: string,
  itemId: string
): Promise<string> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}/content`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching OneDrive file content", networkError);
    return "";
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure(`fetching OneDrive file content (${itemId})`, res);
    return "";
  }

  return res.text();
}

/**
 * Uploads a text file to a specific folder in OneDrive using the Graph API.
 * Creates the file if it does not exist; overwrites if it does.
 *
 * @param accessToken - A valid Azure AD access token
 * @param folderName  - The target folder name in OneDrive root (e.g., "Transcripts")
 * @param fileName    - The name for the file (e.g., "My_Meeting_Transcript.md")
 * @param content     - The plain-text content to write to the file
 */
export async function uploadOneDriveFile(
  accessToken: string,
  folderName: string,
  fileName: string,
  content: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(folderName)}/${encodeURIComponent(fileName)}:/content`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "text/markdown",
      },
      body: content,
    });
  } catch (networkError) {
    logErrorTrace(`Network error uploading file (${fileName})`, networkError);
    throw networkError;
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure(`uploading file (${fileName}) to OneDrive`, res);
    throw new Error(`Upload failed for ${fileName}: HTTP ${res.status}`);
  }
}

/**
 * Overwrites the content of an existing OneDrive file by item ID.
 *
 * @param accessToken - A valid Azure AD access token
 * @param itemId      - The OneDrive file item ID
 * @param content     - The markdown content to write
 */
export async function updateOneDriveFileContent(
  accessToken: string,
  itemId: string,
  content: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}/content`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "text/markdown",
      },
      body: content,
    });
  } catch (networkError) {
    logErrorTrace(`Network error updating OneDrive file (${itemId})`, networkError);
    throw networkError;
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure(`updating OneDrive file (${itemId})`, res);
    throw new Error(`Update failed for ${itemId}: HTTP ${res.status}`);
  }
}

/**
 * Deletes a specific item (file or folder) from OneDrive.
 *
 * @param accessToken - A valid Azure AD access token
 * @param itemId      - The OneDrive item ID to delete
 */
export async function deleteOneDriveItem(
  accessToken: string,
  itemId: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}`;

  const res = await fetchGraphWithRetry(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok && res.status !== 404) {
    await logGraphApiFailure(`deleting OneDrive item (${itemId})`, res);
    throw new Error(`Failed to delete OneDrive item: ${itemId}`);
  }
}

/**
 * Renames a specific item (file or folder) in OneDrive.
 *
 * @param accessToken - A valid Azure AD access token
 * @param itemId      - The OneDrive item ID to rename
 * @param newName     - The new name for the item
 */
export async function renameOneDriveItem(
  accessToken: string,
  itemId: string,
  newName: string
): Promise<void> {
  const url = `${API.GRAPH_BASE_URL}/me/drive/items/${itemId}`;

  const res = await fetchGraphWithRetry(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ name: newName })
  });

  if (!res.ok) {
    await logGraphApiFailure(`renaming OneDrive item (${itemId}) to (${newName})`, res);
    throw new Error(`Failed to rename OneDrive item: ${itemId}`);
  }
}
