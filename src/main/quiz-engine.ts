import { selectNextNote, updateNoteAfterSession } from "./db";
import type { NoteMeta, QuestionResult } from "./types";

export type Difficulty = "easy" | "medium" | "hard" | "stretch";

const DIFFICULTY_ORDER: Difficulty[] = ["easy", "medium", "hard", "stretch"];

export function pickNote(): NoteMeta | null {
  return selectNextNote();
}

export function getStartingDifficulty(noteMeta: NoteMeta): Difficulty {
  if (noteMeta.timesShown === 0) return "medium";
  if (noteMeta.score > 0.7) return "hard";
  if (noteMeta.score < 0.3) return "easy";
  return "medium";
}

export function adjustDifficulty(
  current: Difficulty,
  wasCorrect: boolean,
): Difficulty {
  const idx = DIFFICULTY_ORDER.indexOf(current);

  if (wasCorrect) {
    return DIFFICULTY_ORDER[Math.min(idx + 1, DIFFICULTY_ORDER.length - 1)];
  }
  return DIFFICULTY_ORDER[Math.max(idx - 1, 0)];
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

export function getQuestionCount(wordCount: number): number {
  if (wordCount < 200) return 3;
  if (wordCount < 500) return 4;
  return 5;
}

export function finalizeSession(
  notePath: string,
  results: QuestionResult[],
): void {
  updateNoteAfterSession(notePath, results);
}
