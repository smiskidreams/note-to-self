<script lang="ts">
  import { api } from '../lib/api'
  import type { SessionStart, PendingPrompt } from '../../../main/types'

  let { onSessionReady }: { onSessionReady: (session: SessionStart) => void } = $props()

  let loading: boolean = $state(true)
  let reminder: string | null = $state(null)
  let error: string | null = $state(null)

  async function startQuiz() {
    loading = true
    error = null

    try {
      const session = await api.startSession()
      if (session.reminder) {
        reminder = session.reminder
      }
      onSessionReady(session)
    } catch (e: any) {
      console.error('start-session failed:', e)
      error = `Failed to start session: ${e?.message || 'Unknown error'}. Check your API key and vault path.`
      loading = false
    }
  }

  startQuiz()
</script>

<div class="pre-quiz">
  {#if loading}
    <div class="loading-state">
      <h2>Preparing your quiz...</h2>
      <p>Selecting a note and checking homework</p>
    </div>
  {:else if error}
    <div class="error-state">
      <p class="error">{error}</p>
      <button class="primary" onclick={startQuiz}>Try again</button>
    </div>
  {/if}

  {#if reminder}
    <div class="reminder">
      <p>{reminder}</p>
    </div>
  {/if}
</div>

<style>
  .pre-quiz {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 40vh;
    gap: 1.5rem;
    text-align: center;
  }

  .loading-state h2 {
    font-size: 1.3rem;
    margin-bottom: 0.5rem;
  }

  .loading-state p {
    color: #666;
  }

  .error {
    color: #dc2626;
    margin-bottom: 1rem;
  }

  .reminder {
    background: #fef3c7;
    border: 1px solid #f59e0b;
    border-radius: 6px;
    padding: 0.75rem 1rem;
    font-size: 0.85rem;
    color: #92400e;
  }
</style>
