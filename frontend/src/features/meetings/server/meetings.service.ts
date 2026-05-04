import type { OutlookEvent } from "@/features/meetings/meeting.types";
import { API, APP_LOG_PREFIX } from "@/config/constants";
import {
  assertGraphAuth,
  fetchGraphWithRetry,
  GraphAuthError,
} from "@/server/integrations/graph";

// Re-export so callers don't need to import from two places.
export { GraphAuthError };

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
    console.error(`${APP_LOG_PREFIX} Network error fetching calendar events:`, networkError);
    return [];
  }

  // Throws GraphAuthError so callers can redirect to /login.
  await assertGraphAuth(res);

  if (!res.ok) {
    const text = await res.text();
    console.error(`${APP_LOG_PREFIX} Graph API ${res.status} fetching calendar events:`, text);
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
    console.error(`${APP_LOG_PREFIX} Network error fetching online meeting:`, networkError);
    return null;
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    console.error(`${APP_LOG_PREFIX} Graph API OnlineMeetings:`, await res.text());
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
    console.error(`${APP_LOG_PREFIX} Network error fetching transcripts:`, networkError);
    return [];
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    console.error(`${APP_LOG_PREFIX} Graph API Transcripts:`, await res.text());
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
    console.error(`${APP_LOG_PREFIX} Network error fetching transcript content:`, networkError);
    return "";
  }

  await assertGraphAuth(res);

  if (!res.ok) {
    console.error(`${APP_LOG_PREFIX} Graph API Transcript Content:`, await res.text());
    return "";
  }

  return res.text();
}
