/**
 * Represents an event returned by the Microsoft Graph API (/me/events).
 */
export type OutlookEvent = {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isOnlineMeeting: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: { joinUrl: string };
};

/**
 * Represents a locally processed meeting stored in the SQLite database,
 * including its AI-generated summary and related structured data.
 */
export type LocalMeetingInfo = {
  summary: string;
  action_items?: { id: number; task: string; assignee: string }[];
  decisions?: { id: number; decision_text: string }[];
};
