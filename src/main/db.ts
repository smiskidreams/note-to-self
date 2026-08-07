import Database from "better-sqlite3";
import { app } from "electron";
import { join } from "node:path";
import type { NoteMeta, QuestionResult } from "./types";

interface NoteMetaRow {
  path: string;
  title: string;
  times_shown: number;
  times_correct: number;
  times_wrong: number;
  last_seen: string | null;
  score: number;
  cumulative_score: number;
  cumulative_questions: number;
  created_at: string;
}

interface ColumnInfoRow {
  name: string;
}

interface NoteMetaRow {
  path: string;
  title: string;
  times_shown: number;
  times_correct: number;
  times_wrong: number;
  last_seen: string | null;
  score: number;
  cumulative_score: number;
  cumulative_questions: number;
}

interface PendingPromptRow {
  id: number;
  description: string;
  homework_description: string;
  created_at: string;
  resolved: number;
}

interface ColumnInfoRow {
  name: string;
}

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
      cumulative_questions INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ''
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
  `);

  const columns = db.prepare("PRAGMA table_info(notes_meta)").all() as ColumnInfoRow[];
  if (!columns.some((c) => c.name === "cumulative_score")) {
    db.exec(`
      ALTER TABLE notes_meta ADD COLUMN cumulative_score REAL DEFAULT 0.0;
      ALTER TABLE notes_meta ADD COLUMN cumulative_questions INTEGER DEFAULT 0;
    `);
  }
  if (!columns.some((c) => c.name === "created_at")) {
    const now = new Date().toISOString();
    db.exec(`ALTER TABLE notes_meta ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`);
    db.prepare(`UPDATE notes_meta SET created_at = ? WHERE created_at = ''`).run(now);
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
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notes_meta (path, title, created_at) VALUES (?, ?, ?)
     ON CONFLICT(path) DO UPDATE SET title = excluded.title`,
  ).run(path, title, now);
}

function toNoteMeta(row: NoteMetaRow): NoteMeta {
  return {
    path: row.path,
    title: row.title,
    timesShown: row.times_shown,
    timesCorrect: row.times_correct,
    timesWrong: row.times_wrong,
    lastSeen: row.last_seen,
    score: row.score,
    cumulativeScore: row.cumulative_score,
    cumulativeQuestions: row.cumulative_questions,
    createdAt: row.created_at,
  };
}

export function getAllNotesMeta(): NoteMeta[] {
  const rows = db
    .prepare("SELECT * FROM notes_meta ORDER BY score ASC, last_seen ASC")
    .all() as NoteMetaRow[];
  return rows.map(toNoteMeta);
}

export function getNoteMeta(path: string): NoteMeta | null {
  const row = db
    .prepare("SELECT * FROM notes_meta WHERE path = ?")
    .get(path) as NoteMetaRow | undefined;
  if (!row) return null;
  return toNoteMeta(row);
}

export interface NoteMetaUpdate {
  timesShown: number;
  timesCorrect: number;
  timesWrong: number;
  score: number;
  cumulativeScore: number;
  cumulativeQuestions: number;
}

export function updateNoteMeta(path: string, update: NoteMetaUpdate): void {
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE notes_meta SET times_shown = ?, times_correct = ?, times_wrong = ?, last_seen = ?, score = ?, cumulative_score = ?, cumulative_questions = ? WHERE path = ?",
  ).run(
    update.timesShown,
    update.timesCorrect,
    update.timesWrong,
    now,
    update.score,
    update.cumulativeScore,
    update.cumulativeQuestions,
    path,
  );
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

export function abandonSession(sessionId: number): void {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}