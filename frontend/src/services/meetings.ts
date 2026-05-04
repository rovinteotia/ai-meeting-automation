import type { OutlookEvent } from "@/types/meeting";
import { API } from "@/lib/constants";

// ---------------------------------------------------------------------------
// Custom Error Class
// ---------------------------------------------------------------------------

/**
 * Thrown when the Microsoft Graph API rejects the request due to an invalid
 * or expired access token (HTTP 401). The caller should redirect the user to
 * re-authenticate rather than treating this as a data error.
 */
export class GraphAuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GraphAuthError";
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * A basic wrapper around fetch that implements a simple retry mechanism
 * for HTTP 429 (Too Many Requests) errors.
 */
async function fetchWithRetry(url: string, options: RequestInit, retries = 3, backoff = 2000): Promise<Response> {
  const res = await fetch(url, options);
  
  if (res.status === 429 && retries > 0) {
    const retryAfter = res.headers.get("Retry-After");
    // Graph API might return Retry-After in seconds
    let delay = retryAfter ? parseInt(retryAfter) * 1000 : backoff;
    
    // Add jitter to avoid thundering herd problem
    delay = delay + Math.random() * 1000;
    
    console.warn(`[Graph API 429] Throttled. Retrying in ${Math.round(delay)}ms... (${retries} retries left)`);
    await new Promise(resolve => setTimeout(resolve, delay));
    return fetchWithRetry(url, options, retries - 1, backoff * 1.5);
  }
  
  return res;
}

// ---------------------------------------------------------------------------
// Graph API Service
// ---------------------------------------------------------------------------

/**
 * Fetches a list of calendar events from the Microsoft Graph API
 * with optional date range filtering and custom sort order.
 *
 * @param accessToken - A valid Azure AD access token with Calendars.Read scope
 * @param startFilter - ISO 8601 start datetime string (optional)
 * @param endFilter   - ISO 8601 end datetime string (optional)
 * @param order       - OData $orderby clause string (e.g. "start/dateTime asc")
 * @returns An array of OutlookEvent objects
 * @throws {GraphAuthError} When the token is expired or invalid (HTTP 401)
 */
export async function getMeetings(
  accessToken: string,
  startFilter: string,
  endFilter: string,
  order: string
): Promise<OutlookEvent[]> {
  const now = new Date();
  
  // CalendarView requires startDateTime and endDateTime as query parameters, not $filter.
  // It automatically expands recurring meetings into individual instances.
  const baseUrl = `${API.GRAPH_BASE_URL}/me/calendarView`;
  
  const params = new URLSearchParams({
    startDateTime: startFilter || now.toISOString(),
    // If no end filter, look 7 days ahead by default
    endDateTime: endFilter || new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    "$select": "subject,start,end,isOnlineMeeting,onlineMeetingProvider,onlineMeeting,bodyPreview",
    "$orderby": order,
    "$top": "50",
  });

  const url = `${baseUrl}?${params.toString()}`;

  const res = await fetchWithRetry(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    // Opt-in to caching with explicit tags.
    // Use revalidateTag('meetings') in a Server Action to bust this cache.
    // Ref: NEXTJS15_BEST_PRACTICES.md §2 — caching is explicit and opt-in in Next.js 15
    next: { revalidate: 30, tags: ["meetings", "meetings:calendar"] },
  } as RequestInit & { next: { revalidate: number; tags: string[] } });

  // --- Auth failure: surface as a typed error so the page can redirect -----
  if (res.status === 401) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    const message: string =
      body?.error?.message ?? "Access token is invalid or expired.";
    console.error("[GraphAuthError]", message);
    throw new GraphAuthError(401, message);
  }

  // --- Other non-OK responses -----------------------------------------------
  if (!res.ok) {
    const text = await res.text();
    console.error(`[Graph API ${res.status}]`, text);
    return [];
  }

  const data = (await res.json()) as { value: OutlookEvent[] };
  return data.value;
}

/**
 * Finds an online meeting by its JoinWebUrl.
 * 
 * @param accessToken - A valid Azure AD access token
 * @param joinUrl - The Teams join URL
 * @returns The online meeting object or null if not found
 */
export async function getOnlineMeetingByUrl(
  accessToken: string,
  joinUrl: string
): Promise<Record<string, unknown> | null> {
  // We use filter on joinWebUrl. Note: joinWebUrl must be exactly as in Graph.
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings?$filter=joinWebUrl eq '${joinUrl}'`;
  
  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    // Tag so on-demand revalidation of the online meeting lookup is possible
    next: { tags: ["meetings", "meetings:online"] },
  } as RequestInit & { next: { tags: string[] } });

  if (!res.ok) {
    console.error("[Graph API OnlineMeetings]", await res.text());
    return null;
  }

  const data = (await res.json()) as { value?: Record<string, unknown>[] };
  return data.value?.[0] || null;
}

/**
 * Lists transcripts for a specific online meeting.
 * 
 * @param accessToken - A valid Azure AD access token
 * @param meetingId - The onlineMeeting ID
 * @returns An array of transcript objects
 */
export async function getTranscripts(
  accessToken: string,
  meetingId: string
): Promise<Record<string, unknown>[]> {
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts`;
  
  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    // Tag so revalidateTag('meetings:transcripts') can purge transcript lists
    next: { tags: ["meetings", "meetings:transcripts"] },
  } as RequestInit & { next: { tags: string[] } });

  if (!res.ok) {
    console.error("[Graph API Transcripts]", await res.text());
    return [];
  }

  const data = (await res.json()) as { value?: Record<string, unknown>[] };
  return data.value || [];
}

/**
 * Downloads the content of a specific transcript in VTT format.
 * 
 * @param accessToken - A valid Azure AD access token
 * @param meetingId - The onlineMeeting ID
 * @param transcriptId - The transcript ID
 * @returns The VTT content as a string
 */
export async function getTranscriptContent(
  accessToken: string,
  meetingId: string,
  transcriptId: string
): Promise<string> {
  const url = `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}/transcripts/${transcriptId}/content?$format=text/vtt`;
  
  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    console.error("[Graph API Transcript Content]", await res.text());
    return "";
  }

  return await res.text();
}

