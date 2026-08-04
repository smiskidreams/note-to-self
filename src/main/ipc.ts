import { ipcMain, dialog } from "electron";
import { getAppConfig, setVaultPath } from "./config";
import {
  scanVault,
  parseNote,
  stampFrontmatter,
  getNoteCount,
} from "./vault-reader";
import {
  upsertNoteMeta,
  createSession,
  finishSession as dbFinishSession,
  insertQuestionHistory,
  getPendingPrompts,
  resolvePendingPrompt as dbResolvePendingPrompt,
  insertPendingPrompt,
  getWeakestNotes,
  abandonSession as dbAbandonSession,
  getRelatedNotes,
  upsertEdge,
  strengthenEdge,
  getGraphData,
  getAllNotesMeta,
} from "./db";
import {
  pickNote,
  getStartingDifficulty,
  calculateSessionScore,
  getQuestionCount,
  finalizeSession,
} from "./quiz-engine";
import {
  generateQuestions,
  evaluateAnswer,
  getGapInsight,
  checkPromptMatch,
  inferEdges,
  generateBridgingQuestions,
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
    dbResolvePendingPrompt(id);
  });

  ipcMain.handle("get-weakest-notes", () => {
    return getWeakestNotes();
  });

  ipcMain.handle("abandon-session", (_event, sessionId: number) => {
    dbAbandonSession(sessionId);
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
        dbResolvePendingPrompt(params.promptId);
      }
      return { ...evaluation, resolved: evaluation.score >= 0.5 };
    },
  );

  ipcMain.handle("start-session", async (_event, notePath?: string) => {
    const config = getAppConfig();
    if (!config.vaultPath) throw new Error("No vault path configured");

    if (notePath) {
      const note = parseNote(notePath);
      if (!note) throw new Error("Could not read note file");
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
          dbResolvePendingPrompt(prompt.id);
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
      const totalScore = calculateSessionScore(params.results);
      dbFinishSession(params.sessionId, totalScore);

      for (const result of params.results) {
        insertQuestionHistory(params.notePath, result);
      }

      finalizeSession(params.notePath, params.results);
      stampFrontmatter(params.notePath, {
        last_quizzed: new Date().toISOString().split("T")[0],
      });
    },
  );

  ipcMain.handle("get-graph-data", () => {
    return getGraphData();
  });

  ipcMain.handle("get-related-notes", (_event, notePath: string) => {
    return getRelatedNotes(notePath);
  });

  ipcMain.handle("strengthen-edge", (_event, params: { sourcePath: string; targetPath: string; delta: number }) => {
    strengthenEdge(params.sourcePath, params.targetPath, params.delta);
  });

  ipcMain.handle(
    "infer-edges",
    async (_event, params: { notePath: string; noteTitle: string; noteContent: string }) => {
      const config = getAppConfig();
      if (!config.vaultPath) return [];

      const allMeta = getAllNotesMeta();
      const otherTitles = allMeta
        .filter((n) => n.path !== params.notePath)
        .map((n) => n.title);

      const edges = await inferEdges({
        noteTitle: params.noteTitle,
        noteContent: params.noteContent,
        otherTitles,
      });

      for (const edge of edges) {
        const target = allMeta.find((n) => n.title === edge.targetTitle);
        if (target) {
          upsertEdge(params.notePath, target.path, edge.relationship);
        }
      }

      return edges;
    },
  );

  ipcMain.handle(
    "generate-bridging-questions",
    async (
      _event,
      params: {
        noteATitle: string;
        noteAContent: string;
        noteBTitle: string;
        noteBContent: string;
        count: number;
      },
    ) => {
      return generateBridgingQuestions(params);
    },
  );
}
