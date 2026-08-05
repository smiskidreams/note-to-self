import { ipcMain, dialog } from "electron";
import { getAppConfig, setVaultPath } from "./config";
import { scanVault } from "./vault-reader";
import {
  upsertNoteMeta,
  getPendingPrompts,
  resolvePendingPrompt,
  getWeakestNotes,
  abandonSession,
  insertPendingPrompt,
} from "./db";
import {
  startQuizSession,
  getQuestionCount,
  finalizeSession,
} from "./quiz-engine";
import {
  generateQuestions,
  evaluateAnswer,
  getGapInsight,
} from "./claude-service";
import type { QuestionResult, SessionContext } from "./types";

export function registerIpcHandlers(): void {
  ipcMain.handle("get-config", () => {
    return getAppConfig();
  });

  ipcMain.handle("set-vault-path", (_event, path: string) => {
    setVaultPath(path);
    const notes = scanVault(path);
    for (const note of notes) {
      upsertNoteMeta(note.path, note.title);
    }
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

  ipcMain.handle("check-pending-prompts", () => {
    return getPendingPrompts();
  });

  ipcMain.handle("resolve-pending-prompt", (_event, id: number) => {
    resolvePendingPrompt(id);
  });

  ipcMain.handle("get-weakest-notes", () => {
    return getWeakestNotes();
  });

  ipcMain.handle("abandon-session", (_event, sessionId: number) => {
    abandonSession(sessionId);
  });

  ipcMain.handle(
    "evaluate-homework",
    async (
      _event,
      params: { promptId: number; homeworkDescription: string; answer: string },
    ) => {
      const evaluation = await evaluateAnswer({
        question: params.homeworkDescription,
        userAnswer: params.answer,
        noteContent: params.homeworkDescription,
      });
      if (evaluation.score >= 0.5) {
        resolvePendingPrompt(params.promptId);
      }
      return { ...evaluation, resolved: evaluation.score >= 0.5 };
    },
  );

  ipcMain.handle("start-session", async (_event, notePath?: string) => {
    return startQuizSession(notePath);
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
      const insight = await getGapInsight(params.sessionContext);
      insertPendingPrompt(insight.homeworkPrompt, insight.homeworkDescription);
      return insight;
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
      finalizeSession(params.sessionId, params.notePath, params.results);
    },
  );
}