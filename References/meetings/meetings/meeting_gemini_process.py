"""
Gemini-based meeting transcript structuring script.

Reads meeting_response.json, sends each transcript to Gemini with custom
instructions, and writes structured outputs to meeting_structured.json.
"""

import json
import os
import sys
import time
from typing import Any, Dict, List, Optional

import requests
from dotenv import load_dotenv

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.append(ROOT_DIR)

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL_ID = os.getenv("GEMINI_MODEL_ID")

SOURCE_PATH = "meeting_response.json"
OUTPUT_PATH = "meeting_structured.json"
MAX_CONTENT_CHARS = 4000

SYSTEM_INSTRUCTION = (
    "You are an information extraction agent for meeting transcripts. "
    "Use only the provided transcript data. Do not guess or invent details. "
    "Return a single JSON object that exactly matches the schema described. "
    "If a field is unknown, use null or an empty list. "
    "Keep summaries concise and grounded in the transcript content. "
    "Do not include markdown or extra text."
)

SCHEMA_GUIDE = {
    "summary": "string",
    "events": [
        {
            "type": "meeting_transcript",
            "timestamp": "ISO-8601 or null",
            "title": "string",
            "description": "string",
            "participants": ["person reference string"],
            "source_transcript_id": "string",
        }
    ],
    "people": [
        {
            "name": "string",
            "email": "string",
            "role": "speaker|organizer|attendee|unknown",
            "confidence": 0.0,
        }
    ],
    "projects": [
        {
            "name": "string",
            "confidence": 0.0,
            "evidence": "string",
        }
    ],
    "tasks": [
        {
            "title": "string",
            "owner": "person reference string or null",
            "due_date": "ISO-8601 or null",
            "status": "open|done|blocked|unknown",
            "confidence": 0.0,
        }
    ],
    "edges": [
        {
            "from": "entity reference string",
            "to": "entity reference string",
            "relation": "works_on|requests|depends_on|communicates_with|unknown",
            "evidence": "string",
            "confidence": 0.0,
        }
    ],
    "checkpoints": {
        "person": [
            {
                "person": "person reference string",
                "summary": "string",
                "confidence": 0.0,
            }
        ],
        "project": [
            {
                "project": "string",
                "summary": "string",
                "confidence": 0.0,
            }
        ],
    },
}


def log_step(message: str) -> None:
    print(f"[INFO] {message}")


def load_source() -> Dict[str, Any]:
    source_path = os.path.join(os.path.dirname(__file__), SOURCE_PATH)
    if not os.path.exists(source_path):
        raise SystemExit(f"Missing {source_path}. Run meeting_read.py first.")
    with open(source_path, "r", encoding="utf-8") as f:
        return json.load(f)


def extract_json(text: str) -> Optional[str]:
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    start = text.find("[")
    end = text.rfind("]")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    return None


def truncate_text(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 3] + "..."


def build_prompt(transcript_item: Dict[str, Any], meeting: Optional[Dict[str, Any]]) -> str:
    payload = {
        "meeting": meeting or {},
        "transcript": transcript_item.get("transcript") or {},
        "content": truncate_text(transcript_item.get("content") or "", MAX_CONTENT_CHARS),
    }
    message_json = json.dumps(payload, ensure_ascii=True)
    schema_json = json.dumps(SCHEMA_GUIDE, ensure_ascii=True)
    return (
        "Extract structured information from this meeting transcript.\n"
        "Return JSON that matches this schema (use empty lists/nulls when missing):\n"
        f"{schema_json}\n\n"
        "Meeting transcript data:\n"
        f"{message_json}"
    )


def call_gemini(api_key: str, model_id: str, prompt: str) -> Dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
    payload = {
        "system_instruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": [
            {
                "role": "user",
                "parts": [{"text": prompt}],
            }
        ],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.2,
        },
    }
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }
    response = requests.post(url, headers=headers, json=payload, timeout=60)
    if response.status_code >= 400:
        raise RuntimeError(f"Gemini API error: {response.status_code} - {response.text}")
    data = response.json()
    parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    if not parts:
        raise RuntimeError("Gemini response missing content parts.")
    text = parts[0].get("text") or ""
    if not text.strip():
        raise RuntimeError("Gemini response was empty.")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        extracted = extract_json(text)
        if not extracted:
            raise
        return json.loads(extracted)


def build_meta(transcript_item: Dict[str, Any], meeting: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    transcript = transcript_item.get("transcript") or {}
    return {
        "meeting_id": transcript_item.get("meetingId"),
        "transcript_id": transcript_item.get("transcriptId"),
        "meeting_subject": (meeting or {}).get("subject"),
        "meeting_start": (meeting or {}).get("startDateTime"),
        "meeting_end": (meeting or {}).get("endDateTime"),
        "created_at": transcript.get("createdDateTime"),
        "source": "microsoft_graph",
    }


def build_watermarks(transcript_item: Dict[str, Any]) -> Dict[str, Any]:
    transcript = transcript_item.get("transcript") or {}
    return {
        "transcript_id": transcript_item.get("transcriptId"),
        "created_at": transcript.get("createdDateTime"),
    }


def main() -> None:
    if not GEMINI_API_KEY:
        raise SystemExit("Missing GEMINI_API_KEY in environment.")
    if not GEMINI_MODEL_ID:
        raise SystemExit("Missing GEMINI_MODEL_ID in environment.")

    source = load_source()
    meetings = source.get("online_meetings") or []
    meeting_map = {meeting.get("id"): meeting for meeting in meetings if meeting.get("id")}
    transcripts = source.get("transcripts") or []
    warnings: List[str] = []
    records: List[Dict[str, Any]] = []

    log_step(f"Processing {len(transcripts)} transcript(s) with Gemini")

    for idx, transcript_item in enumerate(transcripts, start=1):
        log_step(f"Structuring transcript {idx}/{len(transcripts)}")
        meeting = meeting_map.get(transcript_item.get("meetingId"))
        prompt = build_prompt(transcript_item, meeting)
        try:
            extracted = call_gemini(GEMINI_API_KEY, GEMINI_MODEL_ID, prompt)
        except Exception as exc:
            warning = f"Failed to process transcript {transcript_item.get('transcriptId')}: {exc}"
            print(warning)
            warnings.append(warning)
            continue

        record = {
            "meta": build_meta(transcript_item, meeting),
            "summary": extracted.get("summary"),
            "events": extracted.get("events") or [],
            "people": extracted.get("people") or [],
            "projects": extracted.get("projects") or [],
            "tasks": extracted.get("tasks") or [],
            "edges": extracted.get("edges") or [],
            "checkpoints": extracted.get("checkpoints") or {"person": [], "project": []},
            "watermarks": build_watermarks(transcript_item),
        }
        records.append(record)
        time.sleep(0.2)

    output = {
        "ingested_at": source.get("ingested_at"),
        "model_id": GEMINI_MODEL_ID,
        "source_file": SOURCE_PATH,
        "records": records,
        "warnings": warnings,
    }

    output_path = os.path.join(os.path.dirname(__file__), OUTPUT_PATH)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(json.dumps(output, indent=2, ensure_ascii=True))
    log_step(f"Wrote structured output to: {output_path}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nCancelled.")
        sys.exit(1)
