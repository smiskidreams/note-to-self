<script lang="ts">
  let { active, onNavigate }: {
    active: string
    onNavigate: (view: string) => void
  } = $props()

  let expanded: boolean = $state(false)

  const items = [
    { id: 'home', label: 'Home', icon: '⌂' },
    { id: 'graph', label: 'Graph', icon: '◈' },
    { id: 'homework', label: 'Homework', icon: '☑' },
    { id: 'settings', label: 'Settings', icon: '⚙' },
  ]
</script>

<nav class="sidebar" class:expanded onmouseenter={() => expanded = true} onmouseleave={() => expanded = false}>
  <div class="logo">
    <span class="logo-icon">✦</span>
    {#if expanded}<span class="logo-text">note to self</span>{/if}
  </div>

  <div class="nav-items">
    {#each items as item}
      <button
        class="nav-item"
        class:active={active === item.id}
        onclick={() => onNavigate(item.id)}
        title={expanded ? undefined : item.label}
      >
        <span class="nav-icon">{item.icon}</span>
        {#if expanded}<span class="nav-label">{item.label}</span>{/if}
      </button>
    {/each}
  </div>
</nav>

<style>
  .sidebar {
    position: fixed;
    left: 0;
    top: 0;
    height: 100vh;
    width: 48px;
    background: #fff;
    border-right: 1px solid #e5e7eb;
    display: flex;
    flex-direction: column;
    padding: 1rem 0;
    gap: 1.5rem;
    transition: width 0.2s ease;
    z-index: 100;
    overflow: hidden;
  }

  .sidebar.expanded {
    width: 180px;
  }

  .logo {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.85rem;
    min-height: 28px;
  }

  .logo-icon {
    font-size: 1.2rem;
    flex-shrink: 0;
  }

  .logo-text {
    font-size: 0.85rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .nav-items {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0 0.5rem;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0.4rem;
    border: none;
    background: none;
    border-radius: 6px;
    cursor: pointer;
    color: #666;
    font-size: 0.85rem;
    white-space: nowrap;
    transition: background 0.15s;
  }

  .nav-item:hover {
    background: #f3f4f6;
    color: #1a1a1a;
  }

  .nav-item.active {
    background: #eff6ff;
    color: #1d4ed8;
  }

  .nav-icon {
    font-size: 1.1rem;
    width: 24px;
    text-align: center;
    flex-shrink: 0;
  }

  .nav-label {
    font-weight: 500;
  }
</style>