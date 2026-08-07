import { ipcMain, dialog } from "electron";
import { getAppConfig, setVaultPath } from "./config";
import {
  scanVault,
  parseNote,
  stampFrontmatter,
} from "./vault-reader";
import {
  upsertNoteMeta,
  createSession,
  finishSession,
  insertQuestionHistory,
  abandonSession,
} from "./db";
import {
  pickNote,
  getQuestionCount,
  calculateSessionScore,
  finalizeSession,
  getNotesForToday,
} from "./quiz-engine";
import {
  generateQuestions,
  evaluateAnswer,
  getGapInsight,
} from "./claude-service";
import type { Note, QuestionResult, SessionContext } from "./types";

function syncVault(vaultPath: string): Note[] {
  const notes = scanVault(vaultPath);
  for (const note of notes) {
    upsertNoteMeta(note.path, note.title);
  }
  return notes;
}

export function registerIpcHandlers(): void {
  ipcMain.handle("get-config", () => {
    return getAppConfig();
  });

  ipcMain.handle("set-vault-path", (_event, path: string) => {
    setVaultPath(path);
    const notes = syncVault(path);
    return { success: true, noteCount: notes.length };
  });

  ipcMain.handle("select-folder", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
      title: "Select your notes folder",
    });
    if (result.canceled) return null;
    return result.filePaths[0];
  });

  ipcMain.handle("get-notes-for-today", () => {
    return getNotesForToday();
  });

  ipcMain.handle("abandon-session", (_event, sessionId: number) => {
    abandonSession(sessionId);
  });

  ipcMain.handle("start-session", async (_event, notePath?: string) => {
    const config = getAppConfig();
    if (!config.vaultPath) throw new Error("No vault path configured");

    syncVault(config.vaultPath);

    if (notePath) {
      const note = parseNote(notePath);
      if (!note) throw new Error("Could not read note file");
      const sessionId = createSession(note.path);
      return { sessionId, note };
    }

    const noteMeta = pickNote();
    if (!noteMeta) throw new Error("No notes found in vault");

    const note = parseNote(noteMeta.path);
    if (!note) throw new Error("Could not read note file");

    const sessionId = createSession(note.path);
    return { sessionId, note };
  });

  ipcMain.handle(
    "generate-questions",
    async (
      _event,
      params: {
        noteContent: string;
        noteTitle?: string;
        difficulty: string;
        wordCount?: number;
      },
    ) => {
      const count = getQuestionCount(params.wordCount ?? 300);
      return generateQuestions({
        noteContent: params.noteContent,
        noteTitle: params.noteTitle ?? "Untitled",
        difficulty: params.difficulty,
        count,
      });
    },
  );

  ipcMain.handle(
    "evaluate-answer",
    async (
      _event,
      params: { question: string; userAnswer: string; noteContent: string },
    ) => {
      return evaluateAnswer(params);
    },
  );

  ipcMain.handle(
    "get-gap-insight",
    async (_event, params: { sessionContext: SessionContext }) => {
      return getGapInsight(params.sessionContext);
    },
  );

  ipcMain.handle(
    "finish-session",
    (
      _event,
      params: {
        sessionId: number;
        notePath: string;
        results: QuestionResult[];
      },
    ) => {
      const totalScore = calculateSessionScore(params.results);
      finishSession(params.sessionId, totalScore);

      for (const result of params.results) {
        insertQuestionHistory(params.notePath, result);
      }

      finalizeSession(params.notePath, params.results);
      stampFrontmatter(params.notePath, {
        last_quizzed: new Date().toISOString().split("T")[0],
      });

      return { totalScore };
    },
  );
}