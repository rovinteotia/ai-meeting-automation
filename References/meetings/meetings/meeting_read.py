"""
Microsoft Graph Online Meeting Transcript workflow (Delegated) using MSAL PublicClientApplication.

Workflow:
1) Pull calendar events for a time range.
2) Extract meeting join URLs from those events.
3) Resolve online meeting IDs via /me/onlineMeetings?$filter=joinWebUrl eq '{url}'.
4) Fetch transcripts + content for each meeting.

Prereqs:
  pip install msal requests
"""

import datetime as dt
import json
import os
import sys
from typing import Any, Dict, Optional, List, Set

import requests

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.append(ROOT_DIR)

from research.utils.auth import acquire_token_public_client
from research.utils import auth as auth_utils

SCOPES = [
    "Calendars.ReadWrite",
    "OnlineMeetings.Read",
    "OnlineMeetingTranscript.Read.All",
    "User.Read",
]

GRAPH_BASE = "https://graph.microsoft.com/v1.0"
RESPONSE_PATH = "meeting_response.json"
DAYS_BACK = 30
DAYS_FORWARD = 1
MAX_TRANSCRIPTS_PER_MEETING = 10


def graph_get(access_token: str, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    url = f"{GRAPH_BASE}{path}"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
    }
    response = requests.get(url, headers=headers, params=params, timeout=30)
    if response.status_code >= 400:
        raise RuntimeError(f"Graph API error: {response.status_code} - {response.text}")
    return response.json()


def graph_get_paged(access_token: str, path: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    url = path if path.startswith("https://") else f"{GRAPH_BASE}{path}"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
    }
    items: List[Dict[str, Any]] = []
    next_params = params
    while url:
        response = requests.get(url, headers=headers, params=next_params, timeout=30)
        if response.status_code >= 400:
            raise RuntimeError(f"Graph API error: {response.status_code} - {response.text}")
        payload = response.json()
        items.extend(payload.get("value") or [])
        url = payload.get("@odata.nextLink")
        next_params = None
    return items


def graph_get_content(access_token: str, path: str) -> str:
    url = f"{GRAPH_BASE}{path}"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "text/vtt",
    }
    response = requests.get(url, headers=headers, timeout=30)
    if response.status_code >= 400:
        raise RuntimeError(f"Graph API error: {response.status_code} - {response.text}")
    content_type = (response.headers.get("Content-Type") or "").lower()
    if "text" in content_type or "json" in content_type or "vtt" in content_type:
        return response.text
    return response.content.decode("utf-8", errors="replace")


def pretty(obj: Any) -> str:
    return json.dumps(obj, indent=4, ensure_ascii=False)


def log_step(message: str) -> None:
    print(f"[INFO] {message}")


def truncate_text(text: str, limit: int = 400) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 3] + "..."


def escape_odata_string(value: str) -> str:
    return value.replace("'", "''")


def format_datetime(value: Optional[str]) -> str:
    return value or "unknown time"


def format_event_line(event: Dict[str, Any], index: Optional[int] = None) -> str:
    subject = event.get("subject") or "No subject"
    start = format_datetime((event.get("start") or {}).get("dateTime"))
    end = format_datetime((event.get("end") or {}).get("dateTime"))
    line = f"{subject} ({start} to {end})"
    if index is not None:
        line = f"{index}. {line}"
    return line


def format_meeting_line(meeting: Dict[str, Any], index: Optional[int] = None) -> str:
    subject = meeting.get("subject") or "No subject"
    meeting_id = meeting.get("id") or "unknown id"
    start = format_datetime(meeting.get("startDateTime"))
    end = format_datetime(meeting.get("endDateTime"))
    line = f"{subject} ({start} to {end}, id: {meeting_id})"
    if index is not None:
        line = f"{index}. {line}"
    return line


def get_join_url(event: Dict[str, Any]) -> Optional[str]:
    online_meeting = event.get("onlineMeeting") or {}
    return (
        online_meeting.get("joinUrl")
        or online_meeting.get("joinWebUrl")
        or event.get("onlineMeetingUrl")
    )


def list_calendar_events(
    token: str,
    start: dt.datetime,
    end: dt.datetime,
) -> List[Dict[str, Any]]:
    params = {
        "startDateTime": start.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "endDateTime": end.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "$top": "50",
        "$orderby": "start/dateTime",
    }
    return graph_get_paged(token, "/me/calendarView", params=params)


def resolve_online_meeting(token: str, join_url: str) -> List[Dict[str, Any]]:
    filter_expr = f"joinWebUrl eq '{escape_odata_string(join_url)}'"
    payload = graph_get(token, "/me/onlineMeetings", params={"$filter": filter_expr})
    return payload.get("value") or []


def get_online_meeting(token: str, meeting_id: str) -> Dict[str, Any]:
    return graph_get(token, f"/me/onlineMeetings/{meeting_id}")


def list_transcripts(token: str, meeting_id: str) -> List[Dict[str, Any]]:
    payload = graph_get(token, f"/me/onlineMeetings/{meeting_id}/transcripts")
    return payload.get("value") or []


def get_transcript(token: str, meeting_id: str, transcript_id: str) -> Dict[str, Any]:
    return graph_get(token, f"/me/onlineMeetings/{meeting_id}/transcripts/{transcript_id}")


def get_transcript_content(token: str, meeting_id: str, transcript_id: str) -> str:
    return graph_get_content(
        token,
        f"/me/onlineMeetings/{meeting_id}/transcripts/{transcript_id}/content",
    )


def main() -> None:
    log_step("Acquiring access token")
    token = acquire_token_public_client(SCOPES)

    warnings: List[str] = []
    now = dt.datetime.now(dt.timezone.utc)
    start = now - dt.timedelta(days=DAYS_BACK)
    end = now + dt.timedelta(days=DAYS_FORWARD)
    log_step(f"Listing calendar events: /me/calendarView ({start.isoformat()} to {end.isoformat()})")
    try:
        events = list_calendar_events(token, start, end)
    except Exception as exc:
        warning = f"Failed to list calendar events: {exc}"
        print(warning)
        warnings.append(warning)
        events = []

    join_urls: Set[str] = set()
    for event in events:
        join_url = get_join_url(event)
        if join_url:
            join_urls.add(join_url)

    if not join_urls:
        warnings.append("No join URLs found in the calendar events range.")

    resolved_meetings: List[Dict[str, Any]] = []
    meeting_details: Dict[str, Dict[str, Any]] = {}
    transcripts: List[Dict[str, Any]] = []

    for idx, join_url in enumerate(sorted(join_urls), start=1):
        log_step(
            f"Resolving online meeting ({idx}/{len(join_urls)}): /me/onlineMeetings?$filter=joinWebUrl eq '...'"
        )
        try:
            meetings = resolve_online_meeting(token, join_url)
        except Exception as exc:
            warning = f"Failed to resolve meeting for join URL: {exc}"
            print(warning)
            warnings.append(warning)
            continue

        if not meetings:
            warnings.append("No online meetings matched a join URL from calendar events.")

        for meeting in meetings:
            meeting_id = meeting.get("id")
            if not meeting_id:
                continue
            if meeting_id not in meeting_details:
                log_step(f"Fetching online meeting: /me/onlineMeetings/{meeting_id}")
                try:
                    meeting_details[meeting_id] = get_online_meeting(token, meeting_id)
                except Exception as exc:
                    warning = f"Failed to fetch meeting {meeting_id}: {exc}"
                    print(warning)
                    warnings.append(warning)
                    continue
                resolved_meetings.append(meeting_details[meeting_id])

            log_step(f"Listing transcripts: /me/onlineMeetings/{meeting_id}/transcripts")
            try:
                meeting_transcripts = list_transcripts(token, meeting_id)
            except Exception as exc:
                warning = f"Failed to list transcripts for meeting {meeting_id}: {exc}"
                print(warning)
                warnings.append(warning)
                continue

            for transcript in meeting_transcripts[:MAX_TRANSCRIPTS_PER_MEETING]:
                transcript_id = transcript.get("id")
                if not transcript_id:
                    continue
                log_step(
                    f"Fetching transcript: /me/onlineMeetings/{meeting_id}/transcripts/{transcript_id}"
                )
                try:
                    transcript_details = get_transcript(token, meeting_id, transcript_id)
                except Exception as exc:
                    warning = f"Failed to fetch transcript {transcript_id}: {exc}"
                    print(warning)
                    warnings.append(warning)
                    continue

                log_step(
                    f"Fetching transcript content: /me/onlineMeetings/{meeting_id}/transcripts/{transcript_id}/content"
                )
                try:
                    content = get_transcript_content(token, meeting_id, transcript_id)
                except Exception as exc:
                    warning = f"Failed to fetch transcript content {transcript_id}: {exc}"
                    print(warning)
                    warnings.append(warning)
                    content = ""

                transcripts.append(
                    {
                        "meetingId": meeting_id,
                        "joinWebUrl": join_url,
                        "transcriptId": transcript_id,
                        "transcript": transcript_details,
                        "content": content,
                    }
                )

    consolidated = {
        "calendar_events": events,
        "online_meetings": resolved_meetings,
        "transcripts": transcripts,
        "warnings": warnings,
    }

    output_json = pretty(consolidated)
    output_path = os.path.join(os.path.dirname(__file__), RESPONSE_PATH)
    log_step(f"Writing consolidated output to: {output_path}")
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(output_json)

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nCancelled.")
        sys.exit(1)
