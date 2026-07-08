import type { OutlookEvent } from "@/features/meetings/types";

export type TranscriptEligibilityResult = {
  eligible: boolean;
  reason: string;
};

export function getTranscriptEligibility(
  meeting: OutlookEvent
): TranscriptEligibilityResult {
  if (!meeting.isOnlineMeeting) {
    return { eligible: false, reason: "not_online_meeting" };
  }

  if (typeof meeting.onlineMeeting?.joinUrl !== "string") {
    return { eligible: false, reason: "missing_join_url" };
  }

  if (meeting.onlineMeeting.joinUrl.trim().length === 0) {
    return { eligible: false, reason: "blank_join_url" };
  }

  if (
    meeting.onlineMeetingProvider &&
    meeting.onlineMeetingProvider !== "teamsForBusiness"
  ) {
    return { eligible: false, reason: "non_teams_provider" };
  }

  return { eligible: true, reason: "eligible" };
}

export function isTranscriptEligibleMeeting(meeting: OutlookEvent): boolean {
  return getTranscriptEligibility(meeting).eligible;
}
