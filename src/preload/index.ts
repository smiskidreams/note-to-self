import { contextBridge, ipcRenderer } from "electron";
import type { QuestionResult, SessionContext } from "../main/types";

const electronAPI = {
  getConfig: () => ipcRenderer.invoke("get-config"),
  setVaultPath: (path: string) => ipcRenderer.invoke("set-vault-path", path),
  selectFolder: () => ipcRenderer.invoke("select-folder"),

  checkPendingPrompts: () => ipcRenderer.invoke("check-pending-prompts"),
  resolvePendingPrompt: (id: number) =>
    ipcRenderer.invoke("resolve-pending-prompt", id),
  getWeakestNotes: () => ipcRenderer.invoke("get-weakest-notes"),
  abandonSession: (sessionId: number) =>
    ipcRenderer.invoke("abandon-session", sessionId),
  evaluateHomework: (params: {
    promptId: number;
    homeworkDescription: string;
    answer: string;
  }) => ipcRenderer.invoke("evaluate-homework", params),

  startSession: (notePath?: string) => ipcRenderer.invoke("start-session", notePath),
  generateQuestions: (params: { noteContent: string; difficulty: string }) =>
    ipcRenderer.invoke("generate-questions", params),
  evaluateAnswer: (params: {
    question: string;
    userAnswer: string;
    noteContent: string;
  }) => ipcRenderer.invoke("evaluate-answer", params),

  getGapInsight: (params: { sessionContext: SessionContext }) =>
    ipcRenderer.invoke("get-gap-insight", params),
  finishSession: (params: {
    sessionId: number;
    notePath: string;
    results: QuestionResult[];
  }) => ipcRenderer.invoke("finish-session", params),

};

contextBridge.exposeInMainWorld("electronAPI", electronAPI);

export type ElectronAPI = typeof electronAPI;
