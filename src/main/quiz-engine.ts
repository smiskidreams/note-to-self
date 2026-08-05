import { selectNextNote, updateNoteAfterSession } from "./db";
import type { NoteMeta, QuestionResult } from "./types";

export function pickNote(): NoteMeta | null {
  return selectNextNote();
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
