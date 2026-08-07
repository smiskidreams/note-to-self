# note-to-self

A desktop app that turns your personal notes into lasting knowledge through daily AI-powered quizzes.

**Repository:** https://sgts.gitlab-dedicated.com/xiao_wei_ter_fromtp/note-to-self
**Demo:** https://drive.google.com/file/d/1VS1U1juJizMvRNaN928PIEJtBavuC-fU/view?usp=sharing

## The problem

I write notes but never revisit them. Knowledge decays, notes pile up, and I can't recall what I once understood.

There's no feedback loop between "I wrote this down" and "I actually know it."

## The solution

note-to-self quizzes you on your own notes daily. Get it right — the note graduates; you've internalised it. Get it wrong — it explains why and points you back.

Your vault shrinks as you grow.

## How it works

note-to-self connects to a folder of markdown notes (e.g. an Obsidian vault) and quizzes you on them using spaced repetition. Instead of passively re-reading, you actively recall — which research shows dramatically improves long-term retention.

Each day, the app tells you which notes are due for review. When you start a quiz:

- AI reads your note and generates questions that test understanding, not just recall
- You answer in your own words
- AI evaluates your response, gives feedback, and flags gaps in your knowledge
- The app schedules your next review based on how well you did — notes you struggle with come back sooner

## Why spaced repetition works

When you learn something new, your memory of it decays over time — this is called the forgetting curve (first described by Hermann Ebbinghaus in 1885). Without review, you forget roughly 70% of new material within 24 hours, and nearly all of it within a week.

But each time you actively recall something at the right moment — just as you're about to forget it — the forgetting curve flattens. The memory becomes more durable, and the next review can happen further in the future.

Spaced repetition exploits this by scheduling reviews at increasing intervals:

- **Day 1:** You learn something. Memory is fresh.
- **Day 2:** You're about to forget. Review now — memory resets and decays more slowly.
- **Day 5:** You're about to forget again. Review — the curve flattens further.
- **Day 12:** Same thing. Each successful recall pushes the next review further out.
- **Eventually:** What once needed daily review only needs a check every few months.

The key insight is that *struggling to recall* is what strengthens memory. Passive re-reading feels easy but doesn't trigger the same consolidation. That's why note-to-self asks you questions instead of just showing you your notes.

## Goals

- **Turn notes into knowledge** — writing notes is step one; retrieval practice is what makes them stick
- **Zero effort to maintain** — no flashcard creation, no manual scheduling; just write notes and the app does the rest
- **Adaptive difficulty** — questions scale from definition-level to synthesis-level based on your history
- **Surface blind spots** — after each session, identify what you thought you knew but didn't

## Tech stack

| Layer | Technology |
|-------|-----------|
| Desktop shell | Electron 43 |
| UI framework | Svelte 5 |
| Build tooling | electron-vite, Vite 8 |
| Language | TypeScript |
| Local database | better-sqlite3 (SQLite, WAL mode) |
| AI backend | Claude API (Anthropic SDK) |
| Note parsing | gray-matter (YAML frontmatter + markdown) |
| Testing | Vitest |

**Architecture:** Single-user desktop app. All data stays local (SQLite in the user's app data folder). The only external call is to the Claude API for question generation and answer evaluation.

## How scheduling works

New notes are introduced up to 5 per day. Returning notes follow a spaced repetition curve:

- First 4 reviews: fixed intervals (1, 3, 5, 7 days)
- After that: interval scales with your cumulative score (better performance = longer gaps between reviews)

## Getting started

```bash
npm install
npm run dev
```

Requires a `.env` file with your Anthropic API key:

```
ANTHROPIC_API_KEY=sk-ant-...
```

To get your Anthropic API key, check in your ~/.claude config in settings.json