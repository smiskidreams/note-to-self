import { selectNextNote, getNoteMeta, updateNoteMeta, resolvePendingPrompt } from "./db";
import type { Evaluation, NoteMeta, QuestionResult } from "./types";

export function pickNote(): NoteMeta | null {
  const candidates = getNoteCandidates(10);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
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

export async function startQuizSession(notePath?: string): Promise<SessionStart> {
  const config = getAppConfig();
  if (!config.vaultPath) throw new Error("No vault path configured");

  if (notePath) {
    const note = parseNote(notePath);
    if (!note) throw new Error("Could not read note file");
    upsertNoteMeta(note.path, note.title);
    const sessionId = createSession(note.path);
    return { sessionId, note, isFromPrompt: false, reminder: null };
  }

  const pendingPrompts = getPendingPrompts();
  let reminder: string | null = null;
  let isFromPrompt = false;

  if (pendingPrompts.length > 0) {
    const prompt = pendingPrompts[0];
    const notes = scanVault(config.vaultPath);

    for (const note of notes) {
      upsertNoteMeta(note.path, note.title);
    }

    const newNotes = notes.filter((n) => {
      const timeSincePrompt = new Date(
        (n.frontmatter?.["last_quizzed"] as string) || "1970-01-01",
      );
      const promptTime = new Date(prompt.createdAt);
      return timeSincePrompt < promptTime || !n.frontmatter?.["last_quizzed"];
    });

    for (const note of newNotes) {
      const excerpt = note.content.slice(0, 500);
      const matches = await checkPromptMatch({
        homeworkDescription: prompt.homeworkDescription,
        noteTitle: note.title,
        noteExcerpt: excerpt,
      });

      if (matches) {
        resolvePendingPrompt(prompt.id);
        const sessionId = createSession(note.path);
        return { sessionId, note, isFromPrompt: true, reminder: null };
      }
    }

    reminder = `Pending homework: ${prompt.description}`;
  } else {
    const notes = scanVault(config.vaultPath);
    for (const note of notes) {
      upsertNoteMeta(note.path, note.title);
    }
  }

  const noteMeta = pickNote();
  if (!noteMeta) throw new Error("No notes found in vault");

  const note = parseNote(noteMeta.path);
  if (!note) throw new Error("Could not read note file");

  const sessionId = createSession(note.path);
  return { sessionId, note, isFromPrompt, reminder };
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
