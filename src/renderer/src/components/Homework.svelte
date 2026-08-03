<script lang="ts">
  import { api } from '../lib/api'
  import type { PendingPrompt, Evaluation } from '../../../main/types'

  let { onBack }: { onBack?: () => void } = $props()

  interface HomeworkItem {
    prompt: PendingPrompt
    answer: string
    evaluation: (Evaluation & { resolved: boolean }) | null
    submitting: boolean
  }

  let items: HomeworkItem[] = $state([])
  let loading: boolean = $state(true)

  async function loadHomework() {
    const prompts = await api.checkPendingPrompts()
    items = prompts.map((p: PendingPrompt) => ({
      prompt: p,
      answer: '',
      evaluation: null,
      submitting: false,
    }))
    loading = false
  }

  async function submitAnswer(item: HomeworkItem) {
    if (!item.answer.trim()) return
    item.submitting = true
    try {
      const result = await api.evaluateHomework({
        promptId: item.prompt.id,
        homeworkDescription: item.prompt.description,
        answer: item.answer,
      })
      item.evaluation = result
      if (result.resolved) {
        item.prompt.resolved = true
      }
    } catch (e: any) {
      item.evaluation = {
        correct: false,
        score: 0,
        explanation: e?.message || 'Failed to evaluate',
        misconceptionFlag: null,
        suggestedDifficulty: 'easy',
        resolved: false,
      }
    }
    item.submitting = false
  }

  loadHomework()
</script>

<div class="homework">
  <div class="header">
    <h2>Homework</h2>
    <button class="secondary" onclick={onBack}>Back</button>
  </div>

  {#if loading}
    <p class="loading-text">Loading...</p>
  {:else if items.length === 0}
    <p class="empty">No homework pending. Complete a quiz to get suggestions.</p>
  {:else}
    <ul class="homework-list">
      {#each items as item}
        <li class="homework-item" class:resolved={item.prompt.resolved}>
          <div class="task-row">
            <input
              type="checkbox"
              checked={item.prompt.resolved}
              disabled
            />
            <span class="task-text">{item.prompt.description}</span>
          </div>

          {#if !item.prompt.resolved}
            <div class="answer-section">
              <textarea
                bind:value={item.answer}
                placeholder="Write your answer here..."
                rows="3"
                disabled={item.submitting}
              ></textarea>
              <button
                class="primary small"
                onclick={() => submitAnswer(item)}
                disabled={item.submitting || !item.answer.trim()}
              >
                {item.submitting ? 'Evaluating...' : 'Submit'}
              </button>
            </div>
          {/if}

          {#if item.evaluation}
            <div class="eval-result" class:pass={item.evaluation.resolved} class:fail={!item.evaluation.resolved}>
              <span class="eval-score">{Math.round(item.evaluation.score * 100)}%</span>
              <p>{item.evaluation.explanation}</p>
              {#if item.evaluation.resolved}
                <span class="resolved-badge">Resolved</span>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .homework {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  h2 {
    font-size: 1.4rem;
  }

  .loading-text, .empty {
    color: #666;
    text-align: center;
    padding: 2rem 0;
  }

  .homework-list {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .homework-item {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .homework-item.resolved {
    opacity: 0.6;
  }

  .task-row {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .task-row input[type="checkbox"] {
    margin-top: 0.2rem;
  }

  .task-text {
    font-size: 0.9rem;
    line-height: 1.5;
  }

  .answer-section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding-left: 1.5rem;
  }

  textarea {
    width: 100%;
    padding: 0.5rem;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 0.85rem;
    font-family: inherit;
    resize: vertical;
  }

  textarea:focus {
    outline: none;
    border-color: #3b82f6;
  }

  .small {
    font-size: 0.8rem;
    padding: 0.35rem 0.75rem;
    align-self: flex-start;
  }

  .eval-result {
    padding: 0.75rem;
    border-radius: 6px;
    font-size: 0.85rem;
    margin-left: 1.5rem;
  }

  .eval-result.pass {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
  }

  .eval-result.fail {
    background: #fffbeb;
    border: 1px solid #fde68a;
  }

  .eval-score {
    font-weight: 600;
    font-size: 0.9rem;
  }

  .eval-result p {
    margin-top: 0.25rem;
    line-height: 1.5;
    color: #374151;
  }

  .resolved-badge {
    display: inline-block;
    margin-top: 0.5rem;
    font-size: 0.75rem;
    background: #bbf7d0;
    color: #166534;
    padding: 0.15rem 0.5rem;
    border-radius: 10px;
  }
</style>