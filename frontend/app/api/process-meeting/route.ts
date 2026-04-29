import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getDbConnection } from '@/lib/db';

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
});

const SCHEMA_GUIDE = {
  summary: "string summary of the meeting",
  tasks: [
    {
      title: "the task description", 
      owner: "name of person responsible", 
      due_date: "YYYY-MM-DD or null"
    }
  ],
  decisions: ["list of key decisions made"]
};

export async function POST(req: Request) {
  try {
    const packageData = await req.json();
    const { subject, meeting_id, transcript } = packageData;

    if (!subject || !meeting_id || !transcript) {
      return NextResponse.json(
        { detail: "Missing required fields (subject, meeting_id, transcript)." },
        { status: 400 }
      );
    }

    const system_instruction = `Analyze the meeting transcript and return a JSON object strictly matching this schema:\n${JSON.stringify(SCHEMA_GUIDE)}`;

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL_NAME || "llama3.1-8b",
      messages: [
        { role: "system", content: system_instruction },
        { role: "user", content: `Subject: ${subject}\nTranscript:\n${transcript}` }
      ],
      temperature: 0.2,
      response_format: { type: "json_object" }
    });

    const responseContent = completion.choices[0].message.content;
    const results = responseContent ? JSON.parse(responseContent) : {};
    
    const db = getDbConnection();
    
    let db_id = 0;
    
    // Execute DB writes in a transaction to ensure integrity
    const transaction = db.transaction(() => {
      // 1. UPSERT Meeting
      const upsertMeetingStmt = db.prepare(`
        INSERT INTO meetings (meeting_id, topic, summary) 
        VALUES (?, ?, ?) 
        ON CONFLICT(meeting_id) DO UPDATE SET 
        topic=excluded.topic, summary=excluded.summary
      `);
      upsertMeetingStmt.run(meeting_id, subject, results.summary || "");
      
      const getMeetingStmt = db.prepare("SELECT id FROM meetings WHERE meeting_id = ?");
      const row = getMeetingStmt.get(meeting_id) as { id: number };
      db_id = row.id;

      // Clear old items if it's an update
      db.prepare("DELETE FROM action_items WHERE meeting_db_id = ?").run(db_id);
      db.prepare("DELETE FROM decisions WHERE meeting_db_id = ?").run(db_id);

      // 2. Insert Action Items
      const insertTaskStmt = db.prepare(`
        INSERT INTO action_items (meeting_db_id, task, assignee, deadline) 
        VALUES (?, ?, ?, ?)
      `);
      for (const task of (results.tasks || [])) {
        insertTaskStmt.run(db_id, task.title, task.owner, task.due_date);
      }

      // 3. Insert Decisions
      const insertDecisionStmt = db.prepare(
        "INSERT INTO decisions (meeting_db_id, decision_text) VALUES (?, ?)"
      );
      for (const decision of (results.decisions || [])) {
        insertDecisionStmt.run(db_id, decision);
      }
    });

    transaction();
    
    console.log(`Meeting '${subject}' stored in SQLite.`);
    
    return NextResponse.json({
      status: "success",
      db_meeting_id: db_id,
      summary: results.summary
    });

  } catch (error: any) {
    console.error("Unexpected error:", error);
    return NextResponse.json({ detail: error.message }, { status: 500 });
  }
}
