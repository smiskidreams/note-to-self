<script lang="ts">
  import type { Evaluation } from '../../../main/types'

  let {
    evaluation,
    onContinue
  }: {
    evaluation: Evaluation
    onContinue: () => void
  } = $props()
</script>

<div class="explanation" class:correct={evaluation.correct && evaluation.confident} class:partial={!evaluation.correct && evaluation.score >= 0.5 && evaluation.confident} class:incorrect={!evaluation.correct && evaluation.score < 0.5 && evaluation.confident} class:unscored={!evaluation.confident}>
  <div class="verdict">
    {#if !evaluation.confident}
      <span class="icon">?</span>
      <span>Unscored — can't verify from notes</span>
    {:else if evaluation.correct}
      <span class="icon">&#10003;</span>
      <span>Correct!</span>
    {:else if evaluation.score >= 0.5}
      <span class="icon">~</span>
      <span>Partial — {Math.round(evaluation.score * 100)}%</span>
    {:else}
      <span class="icon">&#10007;</span>
      <span>Not quite — {Math.round(evaluation.score * 100)}%</span>
    {/if}
  </div>

  <p class="explanation-text">{evaluation.explanation}</p>

  {#if evaluation.misconceptionFlag}
    <div class="misconception">
      <strong>Note check:</strong> {evaluation.misconceptionFlag}
    </div>
  {/if}

  <button class="primary" onclick={onContinue}>
    Continue
  </button>
</div>

<style>
  .explanation {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 8px;
    margin-top: 1rem;
  }

  .explanation.correct {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
  }

  .explanation.partial {
    background: #fffbeb;
    border: 1px solid #fde68a;
  }

  .explanation.incorrect {
    background: #fef2f2;
    border: 1px solid #fecaca;
  }

  .explanation.unscored {
    background: #f5f3ff;
    border: 1px solid #ddd6fe;
  }

  .verdict {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
    font-size: 1.1rem;
  }

  .correct .verdict {
    color: #166534;
  }

  .partial .verdict {
    color: #92400e;
  }

  .incorrect .verdict {
    color: #991b1b;
  }

  .unscored .verdict {
    color: #6d28d9;
  }

  .icon {
    font-size: 1.3rem;
  }

  .explanation-text {
    line-height: 1.6;
    color: #374151;
  }

  .misconception {
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    padding: 0.75rem;
    font-size: 0.85rem;
    color: #92400e;
  }
</style>
