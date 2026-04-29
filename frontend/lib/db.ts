import Database from 'better-sqlite3';
import path from 'path';

const DB_FILE = path.join(process.cwd(), 'meetings.db');

let db: ReturnType<typeof Database> | null = null;

export function getDbConnection() {
  if (!db) {
    db = new Database(DB_FILE);
    
    // Enable PRAGMAs (e.g. foreign keys)
    db.pragma('foreign_keys = ON');
    
    // Initialize tables
    db.exec(`
      CREATE TABLE IF NOT EXISTS meetings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          meeting_id TEXT UNIQUE,
          topic TEXT,
          summary TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS action_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          meeting_db_id INTEGER,
          task TEXT,
          assignee TEXT,
          deadline DATETIME,
          status TEXT DEFAULT 'open',
          FOREIGN KEY (meeting_db_id) REFERENCES meetings(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS decisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          meeting_db_id INTEGER,
          decision_text TEXT,
          FOREIGN KEY (meeting_db_id) REFERENCES meetings(id) ON DELETE CASCADE
      );
    `);
  }
  return db;
}
