import type { ElectronAPI } from "../../../preload/index";

export const api: ElectronAPI = window.electronAPI;

export type {
  AppConfig,
  SessionStart,
  Question,
  Evaluation,
  GapInsight,
  PendingPrompt,
  QuestionResult,
  SessionContext,
  NoteEdge,
  GraphNode,
  GraphData,
} from "../../../main/types";
