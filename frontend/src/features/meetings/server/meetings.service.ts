import "server-only";

import type { OutlookEvent } from "@/features/meetings/meeting.types";
import { API } from "@/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  logGraphApiFailure,
} from "@/server/clients/graph-client";
import { parseGraphDateTime } from "@/features/meetings/lib/meeting-time";

// ---------------------------------------------------------------------------
// Graph API Service
// ---------------------------------------------------------------------------

/**
 * Fetches a list of calendar events from the Microsoft Graph API
 * with optional date range filtering and custom sort order.
 *
 * Uses /me/calendarView which automatically expands recurring meeting
 * instances — unlike /me/events which returns the series parent only.
 *
 * @param accessToken - A valid Azure AD access token with Calendars.Read scope
 * @param startFilter - ISO 8601 start datetime string (optional)
 * @param endFilter   - ISO 8601 end datetime string (optional)
 * @param order       - OData $orderby clause string (e.g. "start/dateTime asc")
 * @returns An array of OutlookEvent objects, or an empty array on non-auth errors
 * @throws {GraphAuthError} When the token is expired or invalid (HTTP 401)
 */
export async function getMeetings(
  accessToken: string,
  startFilter: string,
  endFilter: string,
  order: string
): Promise<OutlookEvent[]> {
  const now = new Date();

  const params = new URLSearchParams({
    startDateTime: startFilter || now.toISOString(),
    endDateTime: endFilter || new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    "$select": "subject,start,end,isOnlineMeeting,onlineMeetingProvider,onlineMeeting,bodyPreview",
    "$orderby": order,
    "$top": "50",
  });

  const url = `${API.GRAPH_BASE_URL}/me/calendarView?${params.toString()}`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      // Calendar data is private and token-bound — keep it out of Next's
      // persistent Data Cache to avoid stale results across users.
      cache: "no-store",
    });
  } catch (networkError) {
    // fetchGraphWithRetry (and the underlying fetch) throws a TypeError when
    // there is a low-level network failure (DNS, connection refused, etc.).
    // Surface a clear message instead of crashing the server component.
    logErrorTrace("Network error fetching calendar events", networkError);
    return [];
  }

  // Throws GraphAuthError so callers can redirect to /login.
  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching calendar events", res);
    return [];
  }

  const data = (await res.json()) as { value: OutlookEvent[] };
  return data.value ?? [];
}

/**
 * Finds an online meeting by its joinWebUrl.
 *
 * @param accessToken - A valid Azure AD access token
 * @param joinUrl     - The Teams join URL
 * @returns The online meeting object or null if not found
 */
export async function getOnlineMeetingByUrl(
  accessToken: string,
  joinUrl: string
): Promise<Record<string, unknown> | null> {
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings?$filter=joinWebUrl eq '${joinUrl}'`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching online meeting", networkError);
    return null;
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching online meeting", res);
    return null;
  }

  const data = (await res.json()) as { value?: Record<string, unknown>[] };
  return data.value?.[0] ?? null;
}

/**
 * Lists transcripts for a specific online meeting.
 *
 * @param accessToken - A valid Azure AD access token
 * @param meetingId   - The onlineMeeting ID
 * @returns An array of transcript objects
 */
export async function getTranscripts(
  accessToken: string,
  meetingId: string
): Promise<Record<string, unknown>[]> {
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching transcripts", networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching transcripts", res);
    return [];
  }

  const data = (await res.json()) as { value?: Record<string, unknown>[] };
  return data.value ?? [];
}

/**
 * Downloads the content of a specific transcript in VTT format.
 *
 * @param accessToken  - A valid Azure AD access token
 * @param meetingId    - The onlineMeeting ID
 * @param transcriptId - The transcript ID
 * @returns The VTT content as a string
 */
export async function getTranscriptContent(
  accessToken: string,
  meetingId: string,
  transcriptId: string
): Promise<string> {
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts/${transcriptId}/content?$format=text/vtt`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error fetching transcript content", networkError);
    return "";
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure("fetching transcript content", res);
    return "";
  }

  return res.text();
}

/**
 * Uploads transcript content to the user's OneDrive.
 * Uses the simple upload API (good for files up to 4MB).
 * 
 * @param accessToken - A valid Azure AD access token
 * @param fileName    - The name of the file to create (e.g., "meeting-2026-05-07.vtt")
 * @param content     - The string content of the transcript
 * @param folderName  - The folder in OneDrive root to save it in (defaults to "Transcripts")
 * @returns The drive item object returned from Microsoft Graph, or null if failed
 */
export async function uploadTranscriptToOneDrive(
  accessToken: string,
  fileName: string,
  content: string,
  folderName: string = "Transcripts"
): Promise<Record<string, unknown> | null> {
  const path = `/${encodeURIComponent(folderName)}/${encodeURIComponent(fileName)}`;
  const url = `${API.GRAPH_BASE_URL}/me/drive/root:${path}:/content`;

  let res: Response;

  try {
    res = await fetchGraphWithRetry(url, {
      method: "PUT",
      headers: { 
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "text/plain",
      },
      body: content,
      cache: "no-store",
    });
  } catch (networkError) {
    logErrorTrace("Network error uploading to OneDrive", networkError);
    return null;
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    await logGraphApiFailure(`uploading transcript to OneDrive (${fileName})`, res);
    return null;
  }

  const data = (await res.json()) as Record<string, unknown>;
  return data;
}

/**
 * Enriches a list of calendar events with their analyzed status.
 *
 * @param meetings - The list of Outlook events to enrich
 * @param analyzedKeys - A Set of composite keys (joinUrl + startTimeISO) that have already been analyzed
 * @returns The enriched list of meetings
 */
export function enrichMeetingsWithAnalyzedStatus(
  meetings: OutlookEvent[],
  analyzedKeys: Set<string>
): OutlookEvent[] {
  return meetings.map((meeting) => {
    const joinUrl = meeting.onlineMeeting?.joinUrl;
    const start = meeting.start;
    
    // Normalize the start time to ISO string to match the DB storage format
    const startDate = parseGraphDateTime(start.dateTime, start.timeZone);
    const startTimeISO = startDate.toISOString();
    
    const key = joinUrl && startTimeISO ? `${joinUrl}_${startTimeISO}` : null;

    return {
      ...meeting,
      isAnalyzed: key ? analyzedKeys.has(key) : false,
    };
  });
}
