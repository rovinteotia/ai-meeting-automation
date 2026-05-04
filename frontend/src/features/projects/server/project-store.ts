import "server-only";

import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Project } from "@/features/projects/project.types";

type ProjectRow = {
  chat_id: string;
  chat_last_updated_at: string | null;
  project_json: string;
};

let db: Database.Database | null = null;

function getDatabase(): Database.Database {
  if (db) {
    return db;
  }

  const dataDir = path.join(process.cwd(), "data");
  mkdirSync(dataDir, { recursive: true });

  db = new Database(path.join(dataDir, "project-insights.sqlite"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_insights (
      chat_id TEXT PRIMARY KEY,
      chat_last_updated_at TEXT,
      project_json TEXT NOT NULL,
      analyzed_at TEXT NOT NULL
    )
  `);

  return db;
}

export function getStoredProjectInsight(
  chatId: string,
  chatLastUpdatedAt?: string | null
): Project | null {
  const row = getDatabase()
    .prepare(
      `
      SELECT chat_id, chat_last_updated_at, project_json
      FROM project_insights
      WHERE chat_id = ?
      `
    )
    .get(chatId) as ProjectRow | undefined;

  if (!row || row.chat_last_updated_at !== (chatLastUpdatedAt ?? null)) {
    return null;
  }

  return JSON.parse(row.project_json) as Project;
}

export function storeProjectInsight(project: Project): void {
  getDatabase()
    .prepare(
      `
      INSERT INTO project_insights (
        chat_id,
        chat_last_updated_at,
        project_json,
        analyzed_at
      )
      VALUES (?, ?, ?, ?)
      ON CONFLICT(chat_id) DO UPDATE SET
        chat_last_updated_at = excluded.chat_last_updated_at,
        project_json = excluded.project_json,
        analyzed_at = excluded.analyzed_at
      `
    )
    .run(
      project.id,
      project.lastUpdatedDateTime ?? null,
      JSON.stringify(project),
      new Date().toISOString()
    );
}
