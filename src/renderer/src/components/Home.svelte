<script lang="ts">
  import { api } from '../lib/api'
  import type { DueNote, SessionStart } from '../../../main/types'

  let {
    onStartQuiz
  }: {
    onStartQuiz: (session: SessionStart) => void
  } = $props()

  let todayNotes: DueNote[] = $state([])
  let loading: boolean = $state(false)
  let error: string | null = $state(null)

  async function loadData() {
    todayNotes = await api.getNotesForToday()
  }

  async function startQuizOn(notePath: string) {
    loading = true
    error = null
    try {
      const session = await api.startSession(notePath)
      onStartQuiz(session)
    } catch (e: any) {
      error = e?.message || 'Failed to start session'
      loading = false
    }
  }

  async function handleStartQuiz() {
    if (todayNotes.length === 0) return
    await startQuizOn(todayNotes[0].path)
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
  {:else if todayNotes.length === 0}
    <p class="empty">All caught up! No notes due for review today.</p>
  {:else}
    <div class="actions">
      <button class="primary" onclick={handleStartQuiz}>Start quiz</button>
    </div>

    {#if error}
      <p class="error">{error}</p>
    {/if}

    <div class="due-section">
      <h3>Due for review</h3>
      <ul class="notes-list">
        {#each todayNotes as note}
          <li>
            <button class="note-row" onclick={() => startQuizOn(note.path)}>
              <span class="note-title">{note.title}</span>
              <span class="badge badge-{note.status}">{note.status === 'new' ? 'New' : note.status === 'overdue' ? 'Overdue' : 'Due'}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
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

  .empty {
    color: #666;
    font-size: 0.95rem;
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

  .due-section {
    width: 100%;
    max-width: 400px;
  }

  .due-section h3 {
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
    max-height: 360px;
    overflow-y: auto;
  }

  .note-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    padding: 0.6rem 0.8rem;
    background: #f9fafb;
    border-radius: 6px;
    border: 1px solid #e5e7eb;
    cursor: pointer;
    text-align: left;
    font: inherit;
  }

  .note-row:hover {
    background: #eff6ff;
    border-color: #bfdbfe;
  }

  .note-title {
    font-size: 0.85rem;
    font-weight: 500;
  }

  .badge {
    font-size: 0.7rem;
    padding: 0.15rem 0.5rem;
    border-radius: 10px;
    font-weight: 500;
  }

  .badge-new {
    background: #dbeafe;
    color: #1e40af;
  }

  .badge-due {
    background: #e5e7eb;
    color: #374151;
  }

  .badge-overdue {
    background: #fef3c7;
    color: #92400e;
  }
</style>