import Anthropic from "@anthropic-ai/sdk";
import type { Question, Evaluation, GapInsight, SessionContext, NoteEdge } from "./types";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic();
  }
  return client;
}

const QUESTION_GEN_SYSTEM = `You are a quiz generator for a spaced-repetition learning app.
Given a user's study note, generate questions that test understanding of the key concepts.
Rules:
- Generate exactly the requested number of questions
- Match the requested difficulty level
- Questions should test UNDERSTANDING, not just recall
- For "easy": definition/identification questions
- For "medium": application/comparison questions
- For "hard": synthesis/evaluation/edge-case questions
- For "stretch": go one level deeper than the note content, connecting to broader concepts
- Output ONLY valid JSON, no markdown fencing

Response format:
[{"id":"q1","text":"...","difficulty":"medium","expectedConcepts":["concept1","concept2"]}]`;

const EVAL_SYSTEM = `You are evaluating a student's answer to a quiz question about their own notes.
Be encouraging but honest. Judge based on conceptual accuracy, not exact wording.

Scoring guide (score is 0.0 to 1.0):
- 0.8-1.0: Thorough, accurate, well-elaborated answer. Set correct=true.
- 0.5-0.7: Right idea but shallow or missing key details. Set correct=false. Explanation should say what's missing.
- 0.2-0.4: Vaguely related but significant gaps. Set correct=false. Explain the correct answer briefly.
- 0.0-0.1: Wrong, random, or "I don't know". Set correct=false. Teach what the answer should be (1-2 sentences).

A one-liner that names the right concept but doesn't explain it = 0.5 range.
The explanation should always teach — tell the student what a complete answer looks like.

Confidence flag (confident field):
- Set confident=true when you can verify the student's reasoning against information in the note.
- Set confident=false when:
  - The note only states procedure/steps (no reasoning), but the student gave a plausible "why" that you cannot confirm or deny from the note alone.
  - The student's reasoning is logically sound but the note doesn't contain enough information to verify it.
- If confident=false, still provide the score as your best estimate, but it won't count toward the student's understanding score.
- If the student's reasoning is clearly WRONG (contradicts the note or is demonstrably incorrect), set confident=true and score low — don't hide bad answers behind the flag.

Output ONLY valid JSON, no markdown fencing.

Response format:
{"correct":true,"score":0.8,"explanation":"Brief explanation","misconceptionFlag":null,"suggestedDifficulty":"medium","confident":true}`;

const GAP_SYSTEM = `You are a learning coach reviewing a completed quiz session.
Based on the student's performance, identify ONE key knowledge gap and suggest ONE specific note they should write.
The homework prompt should be specific and actionable.
Output ONLY valid JSON, no markdown fencing.

Response format:
{"insight":"1-2 sentence observation","homeworkPrompt":"Write a note explaining [topic]","homeworkDescription":"keyword description for matching"}`;

const INFER_EDGES_SYSTEM = `You are analyzing a study note to find how it relates to other notes in a knowledge vault.
Given one note's content and a list of other note titles, identify which notes are likely related.
For each relationship found, specify the type:
- "depends-on": this note requires understanding of the other
- "extends": this note builds on or deepens the other
- "contrasts": this note presents an alternative or opposing view
- "examples": one note provides concrete examples of the other's concepts
- "related": general topical overlap

Only include relationships you are reasonably confident about. Max 5 edges.
Output ONLY valid JSON, no markdown fencing.

Response format:
[{"targetTitle":"Other Note Title","relationship":"depends-on","reason":"brief explanation"}]`;

const BRIDGING_QUESTION_SYSTEM = `You are generating questions that test how two concepts connect.
Given two study notes, generate questions that require understanding BOTH to answer correctly.
Focus on:
- How concept A enables/constrains concept B
- What would break in B if A were different
- How A and B combine in practice
- Contrasts or tensions between them

Output ONLY valid JSON, no markdown fencing.

Response format:
[{"id":"b1","text":"...","difficulty":"medium","expectedConcepts":["from note A","from note B"],"bridgeType":"how A enables B"}]`;

const MATCH_SYSTEM = `Check if a new note addresses a previously suggested homework prompt.
Output ONLY valid JSON, no markdown fencing.

Response format:
{"matches":true,"confidence":0.85}`;

export async function generateQuestions(params: {
  noteContent: string;
  noteTitle: string;
  difficulty: string;
  count: number;
}): Promise<Question[]> {
  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 1024,
    system: QUESTION_GEN_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Here is my study note:\n\nTitle: ${params.noteTitle}\n---\n${params.noteContent}\n---\n\nGenerate ${params.count} questions at "${params.difficulty}" difficulty level.`,
      },
    ],
  });

  const text = extractText(response);
  return JSON.parse(text) as Question[];
}

export async function evaluateAnswer(params: {
  question: string;
  userAnswer: string;
  noteContent: string;
}): Promise<Evaluation> {
  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 512,
    system: EVAL_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Original note content:\n---\n${params.noteContent}\n---\n\nQuestion: ${params.question}\nStudent's answer: ${params.userAnswer}\n\nEvaluate the answer.`,
      },
    ],
  });

  const text = extractText(response);
  return JSON.parse(text) as Evaluation;
}

export async function getGapInsight(
  context: SessionContext,
): Promise<GapInsight> {
  const questionsAndAnswers = context.results
    .map(
      (r, i) =>
        `Q${i + 1} (${r.difficulty}): ${r.questionText}\nAnswer: ${r.userAnswer}\nCorrect: ${r.wasCorrect}`,
    )
    .join("\n\n");

  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 256,
    system: GAP_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Note quizzed: ${context.noteTitle}\n\nQuestions and results:\n${questionsAndAnswers}\n\nOverall score: ${context.totalScore}\n\nIdentify the most important gap and suggest a homework note.`,
      },
    ],
  });

  const text = extractText(response);
  return JSON.parse(text) as GapInsight;
}

export async function checkPromptMatch(params: {
  homeworkDescription: string;
  noteTitle: string;
  noteExcerpt: string;
}): Promise<boolean> {
  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 128,
    system: MATCH_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Homework prompt: "${params.homeworkDescription}"\nNew note title: "${params.noteTitle}"\nNew note content (first 500 chars): "${params.noteExcerpt}"\n\nDoes this note address the homework prompt?`,
      },
    ],
  });

  const text = extractText(response);
  const result = JSON.parse(text) as { matches: boolean; confidence: number };
  return result.matches && result.confidence > 0.6;
}

export async function inferEdges(params: {
  noteTitle: string;
  noteContent: string;
  otherTitles: string[];
}): Promise<{ targetTitle: string; relationship: string; reason: string }[]> {
  if (params.otherTitles.length === 0) return [];

  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 512,
    system: INFER_EDGES_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Analyze this note and find relationships to other notes.\n\nThis note: "${params.noteTitle}"\n---\n${params.noteContent.slice(0, 2000)}\n---\n\nOther notes in the vault:\n${params.otherTitles.map((t) => `- ${t}`).join("\n")}\n\nWhat relationships exist?`,
      },
    ],
  });

  const text = extractText(response);
  return JSON.parse(text);
}

export async function generateBridgingQuestions(params: {
  noteATitle: string;
  noteAContent: string;
  noteBTitle: string;
  noteBContent: string;
  count: number;
}): Promise<Question[]> {
  const response = await getClient().messages.create({
    model: process.env["ANTHROPIC_MODEL"] || "bedrock.claude-sonnet-4-6",
    max_tokens: 512,
    system: BRIDGING_QUESTION_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Generate ${params.count} bridging question(s) connecting these two notes.\n\nNote A: "${params.noteATitle}"\n---\n${params.noteAContent.slice(0, 1500)}\n---\n\nNote B: "${params.noteBTitle}"\n---\n${params.noteBContent.slice(0, 1500)}\n---`,
      },
    ],
  });

  const text = extractText(response);
  return JSON.parse(text) as Question[];
}

function extractText(response: Anthropic.Message): string {
  const block = response.content[0];
  if (block.type === "text") return block.text;
  throw new Error("Unexpected response format from Claude API");
}
