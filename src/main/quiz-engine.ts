import { getAllNotesMeta, getNoteMeta, updateNoteMeta } from "./db";
import type { DueNote, NoteMeta, QuestionResult } from "./types";

const INITIAL_INTERVALS = [1, 3, 5, 7];
const BASE_INTERVAL = 14;
const MAX_NEW_PER_DAY = 5;

function getDueDate(note: NoteMeta): Date {
  if (!note.lastSeen) return new Date(0);

  const lastSeen = new Date(note.lastSeen);
  let intervalDays: number;

  if (note.timesShown <= INITIAL_INTERVALS.length) {
    intervalDays = INITIAL_INTERVALS[note.timesShown - 1];
  } else {
    intervalDays = Math.round(BASE_INTERVAL * note.score * note.score);
    if (intervalDays < 1) intervalDays = 1;
  }

  const due = new Date(lastSeen);
  due.setDate(due.getDate() + intervalDays);
  return due;
}

export function getNotesForToday(): DueNote[] {
  const allNotes = getAllNotesMeta();
  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;

  const returning: DueNote[] = [];
  const newNotes: DueNote[] = [];

  for (const note of allNotes) {
    if (note.lastSeen) {
      const dueDate = getDueDate(note);
      if (dueDate <= now) {
        const overdue = now.getTime() - dueDate.getTime() > oneDayMs;
        returning.push({
          ...note,
          dueDate: dueDate.toISOString(),
          status: overdue ? "overdue" : "due",
        });
      }
    } else {
      newNotes.push({
        ...note,
        dueDate: new Date(0).toISOString(),
        status: "new",
      });
    }
  }

  newNotes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const cappedNew = newNotes.slice(0, MAX_NEW_PER_DAY);

  returning.sort((a, b) => {
    if (a.status === "overdue" && b.status !== "overdue") return -1;
    if (b.status === "overdue" && a.status !== "overdue") return 1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  return [...returning, ...cappedNew];
}

export function pickNote(): NoteMeta | null {
  const today = getNotesForToday();
  return today.length > 0 ? today[0] : null;
}

export function getQuestionCount(wordCount: number): number {
  if (wordCount < 200) return 3;
  if (wordCount < 500) return 4;
  return 5;
}

export function calculateSessionScore(results: QuestionResult[]): number {
  return results
    .filter((r) => r.confident)
    .reduce((total, r) => {
      if (!r.wasCorrect) return total;
      switch (r.difficulty) {
        case "easy":
          return total + 1;
        case "medium":
          return total + 2;
        case "hard":
        case "stretch":
          return total + 3;
        default:
          return total + 1;
      }
    }, 0);
}

export function finalizeSession(
  sessionId: number,
  notePath: string,
  results: QuestionResult[],
): void {
  const meta = getNoteMeta(notePath);
  if (!meta) return;

  const scored = results.filter((r) => r.confident);
  const correct = scored.filter((r) => r.wasCorrect).length;
  const sessionScore = scored.reduce((sum, r) => sum + r.score, 0);

  const cumulativeScore = meta.cumulativeScore + sessionScore;
  const cumulativeQuestions = meta.cumulativeQuestions + scored.length;

  updateNoteMeta(notePath, {
    timesShown: meta.timesShown + 1,
    timesCorrect: meta.timesCorrect + correct,
    timesWrong: meta.timesWrong + (scored.length - correct),
    score: cumulativeQuestions > 0 ? cumulativeScore / cumulativeQuestions : 0,
    cumulativeScore,
    cumulativeQuestions,
  });
}
