<script lang="ts">
  import type { Question } from '../../../main/types'

  let {
    question,
    questionIndex,
    totalQuestions,
    onSubmit
  }: {
    question: Question
    questionIndex: number
    totalQuestions: number
    onSubmit: (answer: string) => void
  } = $props()

  let answer: string = $state('')
  let submitting: boolean = $state(false)

  function handleSubmit(e: Event) {
    e.preventDefault()
    if (!answer.trim() || submitting) return
    submitting = true
    onSubmit(answer.trim())
  }

  $effect(() => {
    question
    answer = ''
    submitting = false
  })
</script>

<div class="question">
  <div class="header">
    <span class="counter">Question {questionIndex + 1} / {totalQuestions}</span>
    <span class="difficulty {question.difficulty}">{question.difficulty}</span>
  </div>

  <p class="question-text">{question.text}</p>

  <form onsubmit={handleSubmit}>
    <textarea
      bind:value={answer}
      placeholder="Type your answer..."
      rows="4"
      disabled={submitting}
    ></textarea>
    <button class="primary" type="submit" disabled={!answer.trim() || submitting}>
      {submitting ? 'Evaluating...' : 'Submit'}
    </button>
  </form>
</div>

<style>
  .question {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .counter {
    font-size: 0.8rem;
    color: #666;
  }

  .difficulty {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    padding: 0.2rem 0.5rem;
    border-radius: 4px;
  }

  .difficulty.easy {
    background: #d1fae5;
    color: #065f46;
  }
  .difficulty.medium {
    background: #fef3c7;
    color: #92400e;
  }
  .difficulty.hard {
    background: #fee2e2;
    color: #991b1b;
  }
  .difficulty.stretch {
    background: #ede9fe;
    color: #5b21b6;
  }

  .question-text {
    font-size: 1.05rem;
    line-height: 1.6;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
