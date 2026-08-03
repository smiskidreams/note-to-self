<script lang="ts">
  import { api } from '../lib/api'

  let { onComplete }: { onComplete: () => void } = $props()

  let selectedPath: string | null = $state(null)
  let noteCount: number = $state(0)
  let loading: boolean = $state(false)
  let error: string | null = $state(null)

  async function handleSelectFolder() {
    const path = await api.selectFolder()
    if (path) {
      selectedPath = path
      error = null
    }
  }

  async function handleConfirm() {
    if (!selectedPath) return
    loading = true
    error = null

    try {
      const result = await api.setVaultPath(selectedPath)
      noteCount = result.noteCount

      if (result.noteCount === 0) {
        error = 'No markdown files found in this folder.'
        loading = false
        return
      }

      onComplete()
    } catch (e) {
      error = 'Failed to scan folder. Please try again.'
      loading = false
    }
  }
</script>

<div class="setup">
  <h1>note to self</h1>
  <p class="subtitle">Point me at your notes folder to get started.</p>

  <div class="folder-picker">
    <button class="primary" onclick={handleSelectFolder}>
      Choose folder
    </button>

    {#if selectedPath}
      <p class="path">{selectedPath}</p>
    {/if}
  </div>

  {#if error}
    <p class="error">{error}</p>
  {/if}

  {#if selectedPath}
    <button class="primary confirm" onclick={handleConfirm} disabled={loading}>
      {loading ? 'Scanning...' : 'Start learning'}
    </button>
  {/if}
</div>

<style>
  .setup {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 60vh;
    gap: 1.5rem;
    text-align: center;
  }

  h1 {
    font-size: 2rem;
  }

  .subtitle {
    color: #666;
    margin-top: -0.5rem;
  }

  .folder-picker {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .path {
    font-size: 0.8rem;
    color: #555;
    background: #f0f0f0;
    padding: 0.4rem 0.8rem;
    border-radius: 4px;
    word-break: break-all;
    max-width: 400px;
  }

  .error {
    color: #dc2626;
    font-size: 0.85rem;
  }

  .confirm {
    margin-top: 1rem;
  }

  .confirm:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
</style>
