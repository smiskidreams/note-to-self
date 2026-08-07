import type { ElectronAPI } from "../../../preload/index";

export const api: ElectronAPI = window.electronAPI;

export type {
  AppConfig,
  DueNote,
  SessionStart,
  Question,
  Evaluation,
  GapInsight,
  QuestionResult,
  SessionContext,
} from "../../../main/types";
