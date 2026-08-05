import { selectNextNote, getNoteMeta, updateNoteMeta, resolvePendingPrompt } from "./db";
import type { Evaluation, NoteMeta, QuestionResult } from "./types";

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

const HOMEWORK_PASS_THRESHOLD = 0.5;

export function resolveHomeworkIfPassed(
  promptId: number,
  evaluation: Evaluation,
): { resolved: boolean } {
  const resolved = evaluation.score >= HOMEWORK_PASS_THRESHOLD;
  if (resolved) {
    resolvePendingPrompt(promptId);
  }
  return { resolved };
}
