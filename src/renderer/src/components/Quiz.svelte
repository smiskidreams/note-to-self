<script lang="ts">
  import { api } from '../lib/api'
  import Question from './Question.svelte'
  import Explanation from './Explanation.svelte'
  import type { SessionStart, Question as QuestionType, Evaluation, QuestionResult, GapInsight, NoteEdge } from '../../../main/types'

  let {
    session,
    onComplete,
    onQuit
  }: {
    session: SessionStart
    onComplete: (results: QuestionResult[], insight: GapInsight) => void
    onQuit: () => void
  } = $props()

  let questions: QuestionType[] = $state([])
  let currentIndex: number = $state(0)
  let results: QuestionResult[] = $state([])
  let currentEvaluation: Evaluation | null = $state(null)
  let loading: boolean = $state(true)
  let error: string | null = $state(null)
  let currentDifficulty: string = $state('medium')
  let bridgingIndices: Set<number> = $state(new Set())
  let bridgingEdge: { sourcePath: string; targetPath: string } | null = $state(null)

  let currentQuestion: QuestionType | undefined = $derived(questions[currentIndex])
  let isBridging: boolean = $derived(bridgingIndices.has(currentIndex))

  async function loadQuestions() {
    try {
      const baseQuestions = await api.generateQuestions({
        noteContent: session.note.content,
        noteTitle: session.note.title,
        difficulty: currentDifficulty,
        wordCount: session.note.wordCount
      })

      const bridged = await tryInsertBridgingQuestion(baseQuestions)
      questions = bridged
      loading = false
    } catch (e) {
      error = 'Failed to generate questions. Check your API key.'
      loading = false
    }
  }

  async function tryInsertBridgingQuestion(baseQuestions: QuestionType[]): Promise<QuestionType[]> {
    try {
      const edges: NoteEdge[] = await api.getRelatedNotes(session.note.path)
      if (edges.length === 0) return baseQuestions

      const strongestEdge = edges[0]
      const relatedPath = strongestEdge.sourcePath === session.note.path
        ? strongestEdge.targetPath
        : strongestEdge.sourcePath

      const graphData = await api.getGraphData()
      const relatedNode = graphData.nodes.find((n: any) => n.id === relatedPath)
      if (!relatedNode) return baseQuestions

      const bridgingQs = await api.generateBridgingQuestions({
        noteATitle: session.note.title,
        noteAContent: session.note.content,
        noteBTitle: relatedNode.title,
        noteBContent: '',
        count: 1
      })

      if (bridgingQs.length === 0) return baseQuestions

      const insertAt = Math.min(2, baseQuestions.length)
      const merged = [...baseQuestions]
      merged.splice(insertAt, 0, bridgingQs[0])
      bridgingIndices = new Set([insertAt])
      bridgingEdge = { sourcePath: session.note.path, targetPath: relatedPath }
      return merged
    } catch {
      return baseQuestions
    }
  }

  async function handleAnswer(answer: string) {
    if (!currentQuestion) return

    try {
      const evaluation = await api.evaluateAnswer({
        question: currentQuestion.text,
        userAnswer: answer,
        noteContent: session.note.content
      })

      currentEvaluation = evaluation

      results.push({
        questionText: currentQuestion.text,
        difficulty: currentQuestion.difficulty,
        userAnswer: answer,
        wasCorrect: evaluation.correct,
        score: evaluation.score,
        gapIdentified: evaluation.misconceptionFlag,
        confident: evaluation.confident
      })

      if (isBridging && evaluation.correct && bridgingEdge) {
        api.strengthenEdge({
          sourcePath: bridgingEdge.sourcePath,
          targetPath: bridgingEdge.targetPath,
          delta: 0.1
        })
      }

      currentDifficulty = evaluation.suggestedDifficulty
    } catch (e) {
      error = 'Failed to evaluate answer. Skipping to next question.'
      advanceToNext()
    }
  }

  async function advanceToNext() {
    currentEvaluation = null

    if (currentIndex + 1 >= questions.length) {
      await finishQuiz()
    } else {
      currentIndex++
    }
  }

  async function finishQuiz() {
    loading = true
    error = null
    try {
      const plainResults = $state.snapshot(results) as QuestionResult[]
      const scoredResults = plainResults.filter(r => r.confident)
      const totalScore = scoredResults.reduce((sum, r) => {
        if (!r.wasCorrect) return sum
        if (r.difficulty === 'easy') return sum + 1
        if (r.difficulty === 'medium') return sum + 2
        return sum + 3
      }, 0)

      const insight = await api.getGapInsight({
        sessionContext: {
          noteTitle: session.note.title,
          noteContent: session.note.content,
          results: plainResults,
          totalScore
        }
      })

      await api.finishSession({
        sessionId: session.sessionId,
        notePath: session.note.path,
        results: plainResults
      })

      api.inferEdges({
        notePath: session.note.path,
        noteTitle: session.note.title,
        noteContent: session.note.content
      })

      onComplete(plainResults, insight)
    } catch (e: any) {
      console.error('finish-session failed:', e)
      error = `Failed to finish session: ${e?.message || 'Unknown error'}`
      loading = false
    }
  }

  function skipToResults() {
    const plainResults = $state.snapshot(results) as QuestionResult[]
    const fallbackInsight = {
      insight: 'Session ended early due to an error.',
      homeworkPrompt: 'Review your notes and try again.',
      homeworkDescription: 'review'
    }
    onComplete(plainResults, fallbackInsight)
  }

  loadQuestions()
</script>

<div class="quiz">
  <div class="note-title">
    <span class="label">Quizzing on:</span>
    <span class="title">{session.note.title}</span>
    {#if session.isFromPrompt}
      <span class="badge">Homework</span>
    {/if}
  </div>

  <div class="quiz-actions">
    <button class="quit-btn" onclick={onQuit}>Quit</button>
  </div>

  {#if loading}
    <div class="loading">
      <p>{questions.length === 0 ? 'Generating questions...' : 'Wrapping up...'}</p>
      <div class="progress-bar"><div class="progress-pulse"></div></div>
    </div>
  {:else if error}
    <div class="error">
      <p>{error}</p>
      {#if currentIndex + 1 >= questions.length || questions.length === 0}
        <button class="secondary" onclick={skipToResults}>Skip to results</button>
      {:else}
        <button class="secondary" onclick={advanceToNext}>Skip question</button>
      {/if}
      <button class="secondary" onclick={finishQuiz}>Retry</button>
    </div>
  {:else if currentQuestion}
    {#if isBridging && !currentEvaluation}
      <div class="bridging-badge">Bridging question — connecting concepts</div>
    {/if}
    {#if currentEvaluation}
      <Explanation evaluation={currentEvaluation} onContinue={advanceToNext} />
    {:else}
      <Question
        question={currentQuestion}
        questionIndex={currentIndex}
        totalQuestions={questions.length}
        onSubmit={handleAnswer}
      />
    {/if}
  {/if}
</div>

<style>
  .quiz {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .note-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .label {
    font-size: 0.8rem;
    color: #666;
  }

  .title {
    font-weight: 600;
  }

  .badge {
    font-size: 0.7rem;
    background: #dbeafe;
    color: #1e40af;
    padding: 0.15rem 0.4rem;
    border-radius: 4px;
    font-weight: 500;
  }

  .loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 3rem 0;
    color: #666;
  }

  .progress-bar {
    width: 200px;
    height: 4px;
    background: #e5e7eb;
    border-radius: 2px;
    overflow: hidden;
  }

  .progress-pulse {
    width: 40%;
    height: 100%;
    background: #3b82f6;
    border-radius: 2px;
    animation: pulse 1.5s ease-in-out infinite;
  }

  @keyframes pulse {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(350%); }
  }

  .error {
    text-align: center;
    padding: 2rem 0;
  }

  .error p {
    color: #dc2626;
    margin-bottom: 1rem;
  }

  .quiz-actions {
    display: flex;
    justify-content: flex-end;
  }

  .quit-btn {
    font-size: 0.75rem;
    color: #666;
    background: none;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 0.3rem 0.6rem;
    cursor: pointer;
  }

  .quit-btn:hover {
    background: #f3f4f6;
  }

  .bridging-badge {
    font-size: 0.75rem;
    color: #7c3aed;
    background: #ede9fe;
    padding: 0.3rem 0.6rem;
    border-radius: 4px;
    font-weight: 500;
    width: fit-content;
  }
</style>
