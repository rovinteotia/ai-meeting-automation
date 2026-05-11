import "server-only";

import { API } from "@/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";

/**
 * Lists files and folders in a specific OneDrive directory.
 * 
 * @param accessToken - A valid Azure AD access token
 * @param folderName  - The folder in OneDrive root to list (defaults to "Transcripts")
 * @returns An array of drive items (files/folders)
 */
export async function listOneDriveFiles(
  accessToken: string,
  folderName: string = "Transcripts"
): Promise<Record<string, unknown>[]> {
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
    // If the folder doesn't exist, Graph returns 404.
    if (res.status === 404) return [];
    
    await logGraphApiFailure(`listing OneDrive files in (${folderName})`, res);
    return [];
  }

  const data = (await res.json()) as { value?: Record<string, unknown>[] };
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
