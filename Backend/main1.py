import os
import json
import logging
import sqlite3

# Third-party imports
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
from openai import OpenAI

# Load environment variables
load_dotenv()

# Setup Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="AI Meeting Automation Platform (SQLite Edition)")

# --- 1. Clients & Configuration ---

llm_client = OpenAI(
    base_url=os.getenv("LLM_BASE_URL"),
    api_key=os.getenv("LLM_API_KEY")
)

DB_FILE = "meetings.db"

# --- 2. Database Refactoring & Initialization ---

def get_db_connection():
    """SQLite connection factory (creates meetings.db if missing)."""
    return sqlite3.connect(DB_FILE)

@app.on_event("startup")
def init_db():
    """Automatically create necessary tables in the SQLite database."""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # 1. Meetings Table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS meetings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                meeting_id TEXT UNIQUE,
                topic TEXT,
                summary TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        """)
        
        # 2. Action Items Table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS action_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                meeting_db_id INTEGER,
                task TEXT,
                assignee TEXT,
                deadline DATETIME,
                status TEXT DEFAULT 'open',
                FOREIGN KEY (meeting_db_id) REFERENCES meetings(id) ON DELETE CASCADE
            );
        """)
        
        # 3. Decisions Table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS decisions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                meeting_db_id INTEGER,
                decision_text TEXT,
                FOREIGN KEY (meeting_db_id) REFERENCES meetings(id) ON DELETE CASCADE
            );
        """)
        
        conn.commit()
        conn.close()
        logger.info(f"✅ SQLite database '{DB_FILE}' initialized successfully.")
    except Exception as e:
        logger.error(f"❌ Failed to initialize SQLite database: {str(e)}")

# --- 3. Data Models ---

class MeetingPackage(BaseModel):
    subject: str
    meeting_id: str
    transcript: str
    participants: list = []

# Schema used to guide the LLM's JSON output
SCHEMA_GUIDE = {
    "summary": "string summary of the meeting",
    "tasks": [
        {
            "title": "the task description", 
            "owner": "name of person responsible", 
            "due_date": "YYYY-MM-DD or null"
        }
    ],
    "decisions": ["list of key decisions made"]
}

# --- 4. API Endpoints ---

@app.post("/process-meeting")
async def process_meeting(package: MeetingPackage):
    """
    Receives meeting data from Power Automate.
    Handles AI analysis and structured database storage.
    """
    try:
        # A. Call the LLM
        system_instruction = (
            "Analyze the meeting transcript and return a JSON object strictly matching this schema:\n"
            f"{json.dumps(SCHEMA_GUIDE)}"
        )

        response = llm_client.chat.completions.create(
            model=os.getenv("LLM_MODEL_NAME"),
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": f"Subject: {package.subject}\nTranscript:\n{package.transcript}"}
            ],
            temperature=0.2,
            response_format={"type": "json_object"}
        )

        results = json.loads(response.choices[0].message.content)
        
        # B. Transactional Database Insert
        conn = get_db_connection()
        cur = conn.cursor()
        try:
            # 1. UPSERT Meeting
            cur.execute(
                """INSERT INTO meetings (meeting_id, topic, summary) 
                   VALUES (?, ?, ?) 
                   ON CONFLICT(meeting_id) DO UPDATE SET 
                   topic=excluded.topic, summary=excluded.summary""",
                (package.meeting_id, package.subject, results.get("summary", ""))
            )
            
            # Get the internal ID (either the new one or the updated one)
            cur.execute("SELECT id FROM meetings WHERE meeting_id = ?", (package.meeting_id,))
            db_id = cur.fetchone()[0]

            # Clear old items if it's an update (Cleanup)
            cur.execute("DELETE FROM action_items WHERE meeting_db_id = ?", (db_id,))
            cur.execute("DELETE FROM decisions WHERE meeting_db_id = ?", (db_id,))

            # 2. Insert Action Items
            for task in results.get("tasks", []):
                cur.execute(
                    """INSERT INTO action_items (meeting_db_id, task, assignee, deadline) 
                       VALUES (?, ?, ?, ?)""",
                    (db_id, task.get('title'), task.get('owner'), task.get('due_date'))
                )

            # 3. Insert Decisions
            for decision in results.get("decisions", []):
                cur.execute(
                    "INSERT INTO decisions (meeting_db_id, decision_text) VALUES (?, ?)",
                    (db_id, decision)
                )

            conn.commit()
            logger.info(f"💾 Meeting '{package.subject}' stored in SQLite.")
            
            return {
                "status": "success",
                "db_meeting_id": db_id,
                "summary": results.get("summary")
            }

        except Exception as db_err:
            conn.rollback()
            logger.error(f"Database error: {str(db_err)}")
            raise HTTPException(status_code=500, detail="Database save failed.")
        finally:
            conn.close()

    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)