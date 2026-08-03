import { readFileSync, readdirSync, writeFileSync, statSync } from "fs";
import { join, basename, extname } from "path";
import matter from "gray-matter";
import type { Note } from "./types";

export function scanVault(vaultPath: string): Note[] {
  const notes: Note[] = [];
  scanDirectory(vaultPath, notes);
  return notes;
}

function scanDirectory(dirPath: string, notes: Note[]): void {
  const entries = readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);

    if (entry.isDirectory() && !entry.name.startsWith(".")) {
      scanDirectory(fullPath, notes);
    } else if (entry.isFile() && extname(entry.name) === ".md") {
      const note = parseNote(fullPath);
      if (note) notes.push(note);
    }
  }
}

export function parseNote(filePath: string): Note | null {
  try {
    const raw = readFileSync(filePath, "utf-8");
    const { data: frontmatter, content } = matter(raw);
    const title = extractTitle(content, filePath);
    const wordCount = content.split(/\s+/).filter((w) => w.length > 0).length;

    return { path: filePath, title, content, frontmatter, wordCount };
  } catch {
    return null;
  }
}

function extractTitle(content: string, filePath: string): string {
  const headingMatch = content.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1].trim();
  return basename(filePath, ".md");
}

export function stampFrontmatter(
  filePath: string,
  data: Record<string, unknown>,
): void {
  try {
    const raw = readFileSync(filePath, "utf-8");
    const parsed = matter(raw);
    const updated = { ...parsed.data, ...data };
    const newContent = matter.stringify(parsed.content, updated);
    writeFileSync(filePath, newContent, "utf-8");
  } catch {
    // silently fail — don't break the app if we can't stamp
  }
}

export function getNoteCount(vaultPath: string): number {
  let count = 0;
  countMarkdownFiles(vaultPath, { count });
  return count;
}

function countMarkdownFiles(dirPath: string, counter: { count: number }): void {
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        countMarkdownFiles(join(dirPath, entry.name), counter);
      } else if (entry.isFile() && extname(entry.name) === ".md") {
        counter.count++;
      }
    }
  } catch {
    // skip inaccessible directories
  }
}
