<script lang="ts">
  import { onMount } from 'svelte'
  import cytoscape from 'cytoscape'
  import { api } from '../lib/api'
  import type { GraphData } from '../../../main/types'

  let { onStartQuiz }: {
    onStartQuiz: (notePath: string) => void
  } = $props()

  let container: HTMLElement
  let cy: cytoscape.Core | null = $state(null)
  let loading: boolean = $state(true)
  let selectedNode: { id: string; title: string; score: number; timesShown: number } | null = $state(null)
  let tooltip: { x: number; y: number } | null = $state(null)

  function scoreToColor(score: number): string {
    if (score <= 0) return '#94a3b8'
    if (score < 0.3) return '#ef4444'
    if (score < 0.6) return '#f59e0b'
    if (score < 0.8) return '#84cc16'
    return '#22c55e'
  }

  function strengthToWidth(strength: number): number {
    return 1 + strength * 3
  }

  function relationshipToStyle(rel: string): string {
    if (rel === 'depends-on') return 'triangle'
    if (rel === 'contrasts') return 'diamond'
    return 'none'
  }

  async function loadGraph() {
    const data: GraphData = await api.getGraphData()

    const elements: cytoscape.ElementDefinition[] = []

    const POSITIONS_KEY = 'note-to-self:graph-positions'
    const savedRaw = localStorage.getItem(POSITIONS_KEY)
    const savedPositions: Record<string, { x: number; y: number }> | null =
      savedRaw ? JSON.parse(savedRaw) : null

    for (const node of data.nodes) {
      const el: any = {
        data: {
          id: node.id,
          label: node.title,
          score: node.score,
          timesShown: node.timesShown,
          lastSeen: node.lastSeen,
        },
      }
      if (savedPositions?.[node.id]) {
        el.position = savedPositions[node.id]
      }
      elements.push(el)
    }

    for (const edge of data.edges) {
      elements.push({
        data: {
          id: `${edge.sourcePath}->${edge.targetPath}`,
          source: edge.sourcePath,
          target: edge.targetPath,
          relationship: edge.relationship,
          strength: edge.strength,
        },
      })
    }

    const nodeIds = data.nodes.map(n => n.id)
    const allHavePositions = savedPositions && nodeIds.every(id => savedPositions[id])

    cy = cytoscape({
      container,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'background-color': (ele: any) => scoreToColor(ele.data('score')),
            'width': (ele: any) => 20 + Math.min(ele.data('timesShown'), 10) * 4,
            'height': (ele: any) => 20 + Math.min(ele.data('timesShown'), 10) * 4,
            'font-size': '11px',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'color': '#374151',
            'text-max-width': '100px',
            'text-wrap': 'ellipsis',
            'border-width': 2,
            'border-color': '#e5e7eb',
          } as any,
        },
        {
          selector: 'edge',
          style: {
            'width': (ele: any) => strengthToWidth(ele.data('strength')),
            'line-color': '#cbd5e1',
            'target-arrow-shape': (ele: any) => relationshipToStyle(ele.data('relationship')),
            'target-arrow-color': '#cbd5e1',
            'curve-style': 'bezier',
            'opacity': 0.7,
          } as any,
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#3b82f6',
          },
        },
        {
          selector: '.highlighted',
          style: {
            'opacity': 1,
            'border-color': '#3b82f6',
          } as any,
        },
        {
          selector: '.dimmed',
          style: {
            'opacity': 0.2,
          } as any,
        },
      ],
      layout: allHavePositions
        ? { name: 'preset' }
        : {
            name: 'cose',
            animate: true,
            animationDuration: 500,
            nodeRepulsion: () => 25000,
            idealEdgeLength: () => 200,
            gravity: 0.15,
            padding: 50,
            nodeDimensionsIncludeLabels: true,
          } as any,
      minZoom: 0.3,
      maxZoom: 3,
    })

    cy.on('tap', 'node', (evt) => {
      const node = evt.target
      selectedNode = {
        id: node.id(),
        title: node.data('label'),
        score: node.data('score'),
        timesShown: node.data('timesShown'),
      }
      const pos = node.renderedPosition()
      tooltip = { x: pos.x, y: pos.y }

      cy!.elements().removeClass('highlighted dimmed')
      const neighborhood = node.neighborhood().add(node)
      neighborhood.addClass('highlighted')
      cy!.elements().not(neighborhood).addClass('dimmed')
    })

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        selectedNode = null
        tooltip = null
        cy!.elements().removeClass('highlighted dimmed')
      }
    })

    cy.on('dragfree', 'node', () => savePositions(POSITIONS_KEY))
    cy.on('layoutstop', () => savePositions(POSITIONS_KEY))

    loading = false
  }

  function savePositions(key: string) {
    if (!cy) return
    const positions: Record<string, { x: number; y: number }> = {}
    cy.nodes().forEach((node) => {
      const pos = node.position()
      positions[node.id()] = { x: pos.x, y: pos.y }
    })
    localStorage.setItem(key, JSON.stringify(positions))
  }

  function handleQuizNode() {
    if (selectedNode) {
      onStartQuiz(selectedNode.id)
    }
  }

  onMount(() => {
    loadGraph()
    const resizeObserver = new ResizeObserver(() => {
      if (cy) cy.resize()
    })
    resizeObserver.observe(container)
    return () => {
      resizeObserver.disconnect()
      if (cy) cy.destroy()
    }
  })
</script>

<div class="graph-view">
  {#if loading}
    <div class="loading">
      <p>Building knowledge graph...</p>
      <div class="progress-bar"><div class="progress-pulse"></div></div>
    </div>
  {/if}

  <div class="graph-container" bind:this={container}></div>

  {#if selectedNode && tooltip}
    <div class="tooltip" style="left: {tooltip.x + 20}px; top: {tooltip.y - 20}px;">
      <div class="tooltip-title">{selectedNode.title}</div>
      <div class="tooltip-stats">
        <span class="stat">Score: {Math.round(selectedNode.score * 100)}%</span>
        <span class="stat">Studied: {selectedNode.timesShown}x</span>
      </div>
      <button class="quiz-btn" onclick={handleQuizNode}>Quiz this note</button>
    </div>
  {/if}

  <div class="legend">
    <div class="legend-item"><span class="dot" style="background: #94a3b8;"></span> Unseen</div>
    <div class="legend-item"><span class="dot" style="background: #ef4444;"></span> Weak</div>
    <div class="legend-item"><span class="dot" style="background: #f59e0b;"></span> Learning</div>
    <div class="legend-item"><span class="dot" style="background: #22c55e;"></span> Strong</div>
  </div>
</div>

<style>
  .graph-view {
    position: relative;
    width: 100%;
    height: calc(100vh - 2rem);
  }

  .graph-container {
    width: 100%;
    height: 100%;
  }

  .loading {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    color: #666;
    z-index: 10;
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

  .tooltip {
    position: absolute;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 0.75rem;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    z-index: 20;
    min-width: 160px;
  }

  .tooltip-title {
    font-weight: 600;
    font-size: 0.85rem;
    margin-bottom: 0.4rem;
  }

  .tooltip-stats {
    display: flex;
    gap: 0.75rem;
    margin-bottom: 0.5rem;
  }

  .stat {
    font-size: 0.75rem;
    color: #666;
  }

  .quiz-btn {
    width: 100%;
    font-size: 0.75rem;
    padding: 0.35rem 0.6rem;
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
  }

  .quiz-btn:hover {
    background: #2563eb;
  }

  .legend {
    position: absolute;
    bottom: 1rem;
    left: 1rem;
    display: flex;
    gap: 1rem;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 0.5rem 0.75rem;
    font-size: 0.7rem;
    color: #666;
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
</style>
