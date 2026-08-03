<script lang="ts">
  import { api } from '../lib/api'
  import type { NoteMeta, SessionStart } from '../../../main/types'

  let {
    onStartQuiz
  }: {
    onStartQuiz: (session: SessionStart) => void
  } = $props()

  let weakestNotes: NoteMeta[] = $state([])
  let loading: boolean = $state(false)
  let error: string | null = $state(null)

  async function loadData() {
    weakestNotes = await api.getWeakestNotes()
  }

  async function handleStartQuiz() {
    loading = true
    error = null
    try {
      const session = await api.startSession()
      onStartQuiz(session)
    } catch (e: any) {
      error = e?.message || 'Failed to start session'
      loading = false
    }
  }

  function handleCancel() {
    loading = false
  }

  loadData()
</script>

<div class="home">
  <h1>note to self</h1>

  {#if loading}
    <div class="loading-section">
      <p>Preparing quiz...</p>
      <div class="progress-bar"><div class="progress-pulse"></div></div>
      <button class="secondary" onclick={handleCancel}>Cancel</button>
    </div>
  {:else}
    <div class="actions">
      <button class="primary" onclick={handleStartQuiz}>Start quiz</button>
    </div>

    {#if error}
      <p class="error">{error}</p>
    {/if}

    {#if weakestNotes.length > 0}
      <div class="weakest-section">
        <h3>Focus areas</h3>
        <ul class="notes-list">
          {#each weakestNotes as note}
            <li>
              <span class="note-title">{note.title}</span>
              <span class="note-score">{note.timesShown === 0 ? 'New' : `${Math.round(note.score * 100)}%`}</span>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  {/if}
</div>

<style>
  .home {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2rem;
    padding-top: 3rem;
  }

  h1 {
    font-size: 1.8rem;
    font-weight: 700;
  }

  .actions {
    display: flex;
    gap: 1rem;
  }

  .error {
    color: #dc2626;
    font-size: 0.85rem;
  }

  .loading-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }

  .loading-section p {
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

  .weakest-section {
    width: 100%;
    max-width: 400px;
  }

  .weakest-section h3 {
    font-size: 0.9rem;
    color: #666;
    margin-bottom: 0.75rem;
  }

  .notes-list {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .notes-list li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.6rem 0.8rem;
    background: #f9fafb;
    border-radius: 6px;
    border: 1px solid #e5e7eb;
  }

  .note-title {
    font-size: 0.85rem;
    font-weight: 500;
  }

  .note-score {
    font-size: 0.75rem;
    color: #666;
    background: #e5e7eb;
    padding: 0.15rem 0.5rem;
    border-radius: 10px;
  }
</style>