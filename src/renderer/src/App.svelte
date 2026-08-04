<script lang="ts">
  import Sidebar from './components/Sidebar.svelte'
  import Setup from './components/Setup.svelte'
  import Home from './components/Home.svelte'
  import Homework from './components/Homework.svelte'
  import Quiz from './components/Quiz.svelte'
  import Results from './components/Results.svelte'
  import Graph from './components/Graph.svelte'
  import { api } from './lib/api'
  import type { SessionStart, QuestionResult, GapInsight } from '../../main/types'

  type View = 'loading' | 'setup' | 'home' | 'homework' | 'quiz' | 'results' | 'graph'

  let view: View = $state('loading')
  let session: SessionStart | null = $state(null)
  let results: QuestionResult[] = $state([])
  let gapInsight: GapInsight | null = $state(null)

  let initialized: boolean = $state(false)

  let showSidebar = $derived(initialized && view !== 'loading')

  let sidebarActive = $derived(
    view === 'quiz' || view === 'results' ? 'home' : view === 'setup' ? 'settings' : view === 'graph' ? 'graph' : view
  )

  async function initialize() {
    try {
      const config = await api.getConfig()
      if (config?.vaultPath) {
        initialized = true
        view = 'home'
      } else {
        view = 'setup'
      }
    } catch (e) {
      console.error('Failed to initialize:', e)
      view = 'setup'
    }
  }

  async function handleNavigate(target: string) {
    if (target === 'home') {
      if (view === 'quiz' && session) {
        await api.abandonSession(session.sessionId)
      }
      session = null
      results = []
      gapInsight = null
      view = 'home'
    } else if (target === 'graph') {
      if (view === 'quiz' && session) {
        await api.abandonSession(session.sessionId)
        session = null
      }
      view = 'graph'
    } else if (target === 'homework') {
      if (view === 'quiz' && session) {
        await api.abandonSession(session.sessionId)
        session = null
      }
      view = 'homework'
    } else if (target === 'settings') {
      view = 'setup'
    }
  }

  async function handleGraphStartQuiz(notePath: string) {
    try {
      const sessionData = await api.startSession(notePath)
      session = sessionData
      view = 'quiz'
    } catch (e) {
      console.error('Failed to start quiz from graph:', e)
    }
  }

  function handleSetupComplete() {
    initialized = true
    view = 'home'
  }

  function handleStartQuiz(sessionData: SessionStart) {
    session = sessionData
    view = 'quiz'
  }

  function handleQuizComplete(questionResults: QuestionResult[], insight: GapInsight) {
    results = questionResults
    gapInsight = insight
    view = 'results'
  }

  async function handleQuit() {
    if (session) {
      await api.abandonSession(session.sessionId)
    }
    session = null
    results = []
    gapInsight = null
    view = 'home'
  }

  function handleResultsDone() {
    session = null
    results = []
    gapInsight = null
    view = 'home'
  }

  initialize()
</script>

{#if showSidebar}
  <Sidebar active={sidebarActive} onNavigate={handleNavigate} />
{/if}

<main class:with-sidebar={showSidebar} class:full-width={view === 'graph'}>
  {#if view === 'loading'}
    <div class="loading">
      <h1>note to self</h1>
      <p>Loading...</p>
    </div>
  {:else if view === 'setup'}
    <Setup onComplete={handleSetupComplete} />
  {:else if view === 'home'}
    <Home onStartQuiz={handleStartQuiz} />
  {:else if view === 'graph'}
    <Graph onStartQuiz={handleGraphStartQuiz} />
  {:else if view === 'homework'}
    <Homework onBack={() => view = 'home'} />
  {:else if view === 'quiz' && session}
    <Quiz {session} onComplete={handleQuizComplete} onQuit={handleQuit} />
  {:else if view === 'results' && gapInsight}
    <Results {results} {gapInsight} onDone={handleResultsDone} />
  {/if}
</main>

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 2rem;
  }

  main.with-sidebar {
    margin-left: 48px;
    max-width: 640px;
    margin-right: auto;
    padding: 2rem 2rem 2rem 2.5rem;
  }

  main.full-width {
    max-width: none;
    padding: 1rem;
  }

  .loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 60vh;
    gap: 0.5rem;
  }

  .loading h1 {
    font-size: 1.8rem;
  }

  .loading p {
    color: #666;
  }

  @media (max-width: 720px) {
    main {
      max-width: 100%;
      padding: 1.5rem 1rem;
    }
    main.with-sidebar {
      max-width: none;
      padding: 1.5rem 1rem;
    }
  }
</style>