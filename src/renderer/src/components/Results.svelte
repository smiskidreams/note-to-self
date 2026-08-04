<script lang="ts">
  import type { QuestionResult, GapInsight } from '../../../main/types'

  let {
    results,
    gapInsight,
    onDone
  }: {
    results: QuestionResult[]
    gapInsight: GapInsight
    onDone: () => void
  } = $props()

  let scoredResults = $derived(results.filter((r) => r.confident))
  let unscoredCount = $derived(results.filter((r) => !r.confident).length)
  let correctCount = $derived(scoredResults.filter((r) => r.wasCorrect).length)
  let totalScore = $derived(
    scoredResults.reduce((sum, r) => {
      if (!r.wasCorrect) return sum
      if (r.difficulty === 'easy') return sum + 1
      if (r.difficulty === 'medium') return sum + 2
      return sum + 3
    }, 0)
  )
</script>

<div class="results">
  <h2>Session complete</h2>

  <div class="score-summary">
    <div class="stat">
      <span class="value">{correctCount}/{scoredResults.length}</span>
      <span class="label">Correct</span>
    </div>
    <div class="stat">
      <span class="value">{totalScore}</span>
      <span class="label">Points</span>
    </div>
    {#if unscoredCount > 0}
      <div class="stat unscored-stat">
        <span class="value">{unscoredCount}</span>
        <span class="label">Unscored</span>
      </div>
    {/if}
  </div>

  <div class="gap-insight">
    <h3>Gap insight</h3>
    <p>{gapInsight.insight}</p>
  </div>

  <div class="homework">
    <h3>Homework</h3>
    <p class="homework-prompt">{gapInsight.homeworkPrompt}</p>
    <p class="homework-note">I'll check for this note next session.</p>
  </div>

  <div class="question-recap">
    <h3>Recap</h3>
    {#each results as result, i}
      <div class="recap-item" class:correct={result.wasCorrect && result.confident} class:incorrect={!result.wasCorrect && result.confident} class:unscored={!result.confident}>
        <span class="recap-icon">{#if !result.confident}?{:else}{result.wasCorrect ? '✓' : '✗'}{/if}</span>
        <span class="recap-text">{result.questionText}</span>
      </div>
    {/each}
  </div>

  <button class="primary" onclick={onDone}>Done</button>
</div>

<style>
  .results {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  h2 {
    font-size: 1.4rem;
  }

  h3 {
    font-size: 1rem;
    margin-bottom: 0.5rem;
    color: #374151;
  }

  .score-summary {
    display: flex;
    gap: 2rem;
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .stat .value {
    font-size: 1.8rem;
    font-weight: 700;
    color: #1a1a1a;
  }

  .stat .label {
    font-size: 0.8rem;
    color: #666;
  }

  .gap-insight {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 8px;
    padding: 1rem;
  }

  .gap-insight p {
    color: #1e40af;
    line-height: 1.6;
  }

  .homework {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 8px;
    padding: 1rem;
  }

  .homework-prompt {
    font-weight: 500;
    color: #166534;
    line-height: 1.5;
  }

  .homework-note {
    font-size: 0.8rem;
    color: #666;
    margin-top: 0.5rem;
  }

  .question-recap {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .recap-item {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    font-size: 0.85rem;
    padding: 0.4rem 0;
  }

  .recap-icon {
    font-weight: 700;
    flex-shrink: 0;
  }

  .recap-item.correct .recap-icon {
    color: #16a34a;
  }

  .recap-item.incorrect .recap-icon {
    color: #dc2626;
  }

  .recap-item.unscored .recap-icon {
    color: #6d28d9;
  }

  .unscored-stat .value {
    color: #6d28d9;
  }

  .recap-text {
    color: #555;
  }
</style>
