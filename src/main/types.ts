export interface Note {
  path: string;
  title: string;
  content: string;
  frontmatter: Record<string, unknown>;
  wordCount: number;
}

export interface NoteMeta {
  path: string;
  title: string;
  timesShown: number;
  timesCorrect: number;
  timesWrong: number;
  lastSeen: string | null;
  score: number;
}

export interface Question {
  id: string;
  text: string;
  difficulty: "easy" | "medium" | "hard" | "stretch";
  expectedConcepts: string[];
}

export interface Evaluation {
  correct: boolean;
  score: number;
  explanation: string;
  misconceptionFlag: string | null;
  suggestedDifficulty: "easy" | "medium" | "hard";
  confident: boolean;
}

export interface GapInsight {
  insight: string;
  homeworkPrompt: string;
  homeworkDescription: string;
}

export interface PendingPrompt {
  id: number;
  description: string;
  homeworkDescription: string;
  createdAt: string;
  resolved: boolean;
}

export interface SessionStart {
  sessionId: number;
  note: Note;
  isFromPrompt: boolean;
  reminder: string | null;
}

export interface QuestionResult {
  questionText: string;
  difficulty: string;
  userAnswer: string;
  wasCorrect: boolean;
  score: number;
  gapIdentified: string | null;
  confident: boolean;
}

export interface SessionContext {
  noteTitle: string;
  noteContent: string;
  results: QuestionResult[];
  totalScore: number;
}

export interface NoteEdge {
  sourcePath: string;
  targetPath: string;
  relationship: "depends-on" | "extends" | "contrasts" | "examples" | "related";
  strength: number;
  claudeGenerated: boolean;
  createdAt: string;
}

export interface GraphNode {
  id: string;
  title: string;
  score: number;
  timesShown: number;
  lastSeen: string | null;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: NoteEdge[];
}

export interface AppConfig {
  vaultPath: string | null;
}
