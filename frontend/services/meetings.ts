import { getDbConnection } from "@/lib/db";
import type { OutlookEvent, LocalMeetingInfo } from "@/types/meeting";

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
  let filterStr = "";

  if (startFilter && endFilter) {
    filterStr = `start/dateTime ge '${startFilter}' and start/dateTime le '${endFilter}'`;
  } else if (startFilter) {
    filterStr = `start/dateTime ge '${startFilter}'`;
  }

  const url = `https://graph.microsoft.com/v1.0/me/events?$select=subject,start,end,isOnlineMeeting,onlineMeetingProvider,onlineMeeting&$orderby=${encodeURIComponent(order)}&$filter=${encodeURIComponent(filterStr)}&$top=30`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    // Short revalidation window to keep data reasonably fresh
    next: { revalidate: 10 },
  });

  // --- Auth failure: surface as a typed error so the page can redirect -----
  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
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

  const data = await res.json();
  return data.value as OutlookEvent[];
}

// ---------------------------------------------------------------------------
// SQLite Service
// ---------------------------------------------------------------------------

/**
 * Retrieves AI-processed transcript data for a given meeting
 * from the local SQLite database.
 *
 * @param meetingId - The Microsoft Graph meeting ID (event ID)
 * @returns LocalMeetingInfo if found, otherwise undefined
 */
export function getProcessedMeeting(meetingId: string): LocalMeetingInfo | undefined {
  const db = getDbConnection();

  const meetingRecord = db
    .prepare("SELECT * FROM meetings WHERE meeting_id = ?")
    .get(meetingId) as { id: number; summary: string } | undefined;

  if (!meetingRecord) return undefined;

  return {
    summary: meetingRecord.summary,
    action_items: db
      .prepare("SELECT * FROM action_items WHERE meeting_db_id = ?")
      .all(meetingRecord.id) as LocalMeetingInfo["action_items"],
    decisions: db
      .prepare("SELECT * FROM decisions WHERE meeting_db_id = ?")
      .all(meetingRecord.id) as LocalMeetingInfo["decisions"],
  };
}
