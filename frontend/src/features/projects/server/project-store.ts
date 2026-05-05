import "server-only";

import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Project } from "@/features/projects/project.types";

type ProjectRow = {
  chat_id: string;
  chat_last_updated_at: string | null;
  analysis_version: number;
  project_json: string;
};

let db: Database.Database | null = null;
const PROJECT_INSIGHT_ANALYSIS_VERSION = 5;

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
      analysis_version INTEGER NOT NULL DEFAULT 1,
      project_json TEXT NOT NULL,
      analyzed_at TEXT NOT NULL
    )
  `);
  try {
    db.exec(`
      ALTER TABLE project_insights
      ADD COLUMN analysis_version INTEGER NOT NULL DEFAULT 1
    `);
  } catch {
    // Column already exists in upgraded databases.
  }

  return db;
}

export function getStoredProjectInsight(
  chatId: string,
  chatLastUpdatedAt?: string | null
): Project | null {
  const row = getDatabase()
    .prepare(
      `
      SELECT chat_id, chat_last_updated_at, analysis_version, project_json
      FROM project_insights
      WHERE chat_id = ?
      `
    )
    .get(chatId) as ProjectRow | undefined;

  if (
    !row ||
    row.chat_last_updated_at !== (chatLastUpdatedAt ?? null) ||
    row.analysis_version !== PROJECT_INSIGHT_ANALYSIS_VERSION
  ) {
    return null;
  }

  return JSON.parse(row.project_json) as Project;
}

export function getLatestStoredProjectInsight(chatId: string): Project | null {
  const row = getDatabase()
    .prepare(
      `
      SELECT chat_id, chat_last_updated_at, analysis_version, project_json
      FROM project_insights
      WHERE chat_id = ?
      `
    )
    .get(chatId) as ProjectRow | undefined;

  if (!row || row.analysis_version !== PROJECT_INSIGHT_ANALYSIS_VERSION) {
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
        analysis_version,
        project_json,
        analyzed_at
      )
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(chat_id) DO UPDATE SET
        chat_last_updated_at = excluded.chat_last_updated_at,
        analysis_version = excluded.analysis_version,
        project_json = excluded.project_json,
        analyzed_at = excluded.analyzed_at
      `
    )
    .run(
      project.id,
      project.lastUpdatedDateTime ?? null,
      PROJECT_INSIGHT_ANALYSIS_VERSION,
      JSON.stringify(project),
      new Date().toISOString()
    );
}
