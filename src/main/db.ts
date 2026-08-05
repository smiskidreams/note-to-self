import Database from "better-sqlite3";
import { app } from "electron";
import { join } from "path";
import type { NoteMeta, PendingPrompt, QuestionResult } from "./types";

let db: InstanceType<typeof Database>;

export async function initializeDatabase(): Promise<void> {
  const dbPath = join(app.getPath("userData"), "note-to-self.db");
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  runMigrations();
}

function runMigrations(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes_meta (
      path TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      times_shown INTEGER DEFAULT 0,
      times_correct INTEGER DEFAULT 0,
      times_wrong INTEGER DEFAULT 0,
      last_seen TEXT,
      score REAL DEFAULT 0.0,
      cumulative_score REAL DEFAULT 0.0,
      cumulative_questions INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS question_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_path TEXT NOT NULL,
      question_text TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      user_answer TEXT NOT NULL,
      was_correct INTEGER NOT NULL,
      gap_identified TEXT,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pending_prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      description TEXT NOT NULL,
      homework_description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_path TEXT NOT NULL,
      total_score INTEGER DEFAULT 0,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS note_edges (
      source_path TEXT NOT NULL,
      target_path TEXT NOT NULL,
      relationship TEXT NOT NULL,
      strength REAL DEFAULT 0.5,
      claude_generated INTEGER DEFAULT 1,
      created_at TEXT NOT NULL,
      PRIMARY KEY (source_path, target_path)
    );
  `);

  const columns = db.prepare("PRAGMA table_info(notes_meta)").all() as any[];
  if (!columns.some((c: any) => c.name === "cumulative_score")) {
    db.exec(`
      ALTER TABLE notes_meta ADD COLUMN cumulative_score REAL DEFAULT 0.0;
      ALTER TABLE notes_meta ADD COLUMN cumulative_questions INTEGER DEFAULT 0;
    `);
  }
}

export function getConfig(key: string): string | null {
  const row = db.prepare("SELECT value FROM config WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setConfig(key: string, value: string): void {
  db.prepare("INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)").run(
    key,
    value,
  );
}

export function upsertNoteMeta(path: string, title: string): void {
  db.prepare(
    `INSERT INTO notes_meta (path, title) VALUES (?, ?)
     ON CONFLICT(path) DO UPDATE SET title = excluded.title`,
  ).run(path, title);
}

export function getAllNotesMeta(): NoteMeta[] {
  const rows = db
    .prepare("SELECT * FROM notes_meta ORDER BY score ASC, last_seen ASC")
    .all() as any[];
  return rows.map((row) => ({
    path: row.path,
    title: row.title,
    timesShown: row.times_shown,
    timesCorrect: row.times_correct,
    timesWrong: row.times_wrong,
    lastSeen: row.last_seen,
    score: row.score,
  }));
}

export function getNoteCandidates(limit: number = 10): NoteMeta[] {
  const rows = db
    .prepare(
      `SELECT * FROM notes_meta
       ORDER BY
         CASE WHEN last_seen IS NULL THEN 0 ELSE 1 END,
         score ASC,
         last_seen ASC
       LIMIT ?`,
    )
    .all(limit) as any[];
  return rows.map((row) => ({
    path: row.path,
    title: row.title,
    timesShown: row.times_shown,
    timesCorrect: row.times_correct,
    timesWrong: row.times_wrong,
    lastSeen: row.last_seen,
    score: row.score,
  }));
}

export function getNoteMetaByPath(path: string): NoteMeta | null {
  const row = db.prepare("SELECT * FROM notes_meta WHERE path = ?").get(path) as any | undefined;
  if (!row) return null;
  return {
    path: row.path,
    title: row.title,
    timesShown: row.times_shown,
    timesCorrect: row.times_correct,
    timesWrong: row.times_wrong,
    lastSeen: row.last_seen,
    score: row.score,
  };
}

export function updateNoteAfterSession(
  path: string,
  results: QuestionResult[],
): void {
  const scored = results.filter((r) => r.confident);
  const correct = scored.filter((r) => r.wasCorrect).length;
  const totalScore = scored.reduce((sum, r) => sum + r.score, 0);
  const now = new Date().toISOString();

  const meta = db
    .prepare("SELECT * FROM notes_meta WHERE path = ?")
    .get(path) as any | undefined;
  if (!meta) return;

  const timesShown = meta.times_shown + 1;
  const timesCorrect = meta.times_correct + correct;
  const timesWrong = meta.times_wrong + (scored.length - correct);
  const cumulativeScore = (meta.cumulative_score || 0) + totalScore;
  const cumulativeQuestions = (meta.cumulative_questions || 0) + scored.length;
  const score = cumulativeQuestions > 0 ? cumulativeScore / cumulativeQuestions : 0;

  db.prepare(
    "UPDATE notes_meta SET times_shown = ?, times_correct = ?, times_wrong = ?, last_seen = ?, score = ?, cumulative_score = ?, cumulative_questions = ? WHERE path = ?",
  ).run(timesShown, timesCorrect, timesWrong, now, score, cumulativeScore, cumulativeQuestions, path);
}

export function createSession(notePath: string): number {
  const now = new Date().toISOString();
  const result = db
    .prepare("INSERT INTO sessions (note_path, timestamp) VALUES (?, ?)")
    .run(notePath, now);
  return Number(result.lastInsertRowid);
}

export function finishSession(sessionId: number, totalScore: number): void {
  db.prepare("UPDATE sessions SET total_score = ? WHERE id = ?").run(
    totalScore,
    sessionId,
  );
}

export function insertQuestionHistory(
  notePath: string,
  result: QuestionResult,
): void {
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO question_history (note_path, question_text, difficulty, user_answer, was_correct, gap_identified, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(
    notePath,
    result.questionText,
    result.difficulty,
    result.userAnswer,
    result.wasCorrect ? 1 : 0,
    result.gapIdentified,
    now,
  );
}

export function getPendingPrompts(): PendingPrompt[] {
  const rows = db
    .prepare(
      "SELECT * FROM pending_prompts WHERE resolved = 0 ORDER BY created_at DESC",
    )
    .all() as any[];
  return rows.map((row) => ({
    id: row.id,
    description: row.description,
    homeworkDescription: row.homework_description,
    createdAt: row.created_at,
    resolved: Boolean(row.resolved),
  }));
}

export function insertPendingPrompt(
  description: string,
  homeworkDescription: string,
): void {
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO pending_prompts (description, homework_description, created_at) VALUES (?, ?, ?)",
  ).run(description, homeworkDescription, now);
}

export function resolvePendingPrompt(id: number): void {
  db.prepare("UPDATE pending_prompts SET resolved = 1 WHERE id = ?").run(id);
}

export function getWeakestNotes(): NoteMeta[] {
  const rows = db
    .prepare(
      "SELECT * FROM notes_meta ORDER BY times_shown ASC, score ASC LIMIT 5",
    )
    .all() as any[];
  return rows.map((row) => ({
    path: row.path,
    title: row.title,
    timesShown: row.times_shown,
    timesCorrect: row.times_correct,
    timesWrong: row.times_wrong,
    lastSeen: row.last_seen,
    score: row.score,
  }));
}

export function abandonSession(sessionId: number): void {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}
