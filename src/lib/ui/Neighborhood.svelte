<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { tick } from 'svelte'
  import { app } from '../app/state.svelte'
  import { neighborhood } from '../graph/neighborhood'
  import { layoutHood } from '../stage/layout'
  import { nearestInDirection, type Dir } from '../stage/nav'
  import HexCell from './graph/HexCell.svelte'
  import SealedPlate from './graph/SealedPlate.svelte'
  import BedrockTab from './graph/BedrockTab.svelte'

  // 0 until measured; layout falls back to 620 so jsdom tests and the first frame still render.
  let width = $state(0)
  let height = $state(0)
  let svg: SVGSVGElement | undefined = $state()
  // Suppress the refocus glide until the real size has been measured and rendered once.
  let ready = $state(false)
  $effect(() => {
    if (ready || width === 0) return
    const id = requestAnimationFrame(() => (ready = true))
    return () => cancelAnimationFrame(id)
  })

  const hood = $derived(app.model && app.focusId ? neighborhood(app.model, app.focusId, app.hops) : null)
  const lay = $derived(hood ? layoutHood(hood, width || 620, height || 620) : null)
  const focusNode = $derived(lay?.nodes.find((n) => n.kind === 'focus'))
  const ticks = Array.from({ length: 24 }, (_, i) => (i * 15 * Math.PI) / 180)
  // Re-focus the activated cell after re-render: it may switch component (plate → focus hex) and lose DOM focus.
  const go = (id: string) => {
    app.go(id)
    tick().then(() => svg?.querySelector<SVGGElement>(`[data-key="${CSS.escape(id)}"]`)?.focus())
  }

  const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      app.back()
      return
    }
    const dir = DIRS[e.key]
    if (!dir || !lay || !svg) return
    const current = (document.activeElement as Element | null)?.closest('[data-key]')?.getAttribute('data-key')
    const focusable = lay.nodes.filter((n) => n.cellId)
    const next = current ? nearestInDirection(focusable, current, dir) : focusNode?.key
    if (!next) return
    e.preventDefault()
    svg.querySelector<SVGGElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
  }
</script>

<section class="stage" class:ready bind:clientWidth={width} bind:clientHeight={height} aria-label="Neighborhood graph">
  <header class="ghead label">
    Neighborhood · <b>{app.hops}-hop</b> · centered on {hood?.focus.name}
    <button class="hops" data-hint="hops" aria-pressed={app.hops === 2} onclick={() => (app.hops = app.hops === 2 ? 1 : 2)}>
      {app.hops === 2 ? 'Show 1-hop' : 'Show 2-hop'}
    </button>
  </header>

  {#if lay}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <svg bind:this={svg} width={lay.width} height={lay.height} role="group" aria-label="Cells around {hood?.focus.name}" onkeydown={onKey}>
      <defs>
        <pattern id="tp-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line class="hatch-line" x1="0" y1="0" x2="0" y2="6" />
        </pattern>
        {#each ['call', 'sealed', 'bedrock'] as k (k)}
          <marker id="tp-arrow-{k}" class="arrow {k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" />
          </marker>
        {/each}
      </defs>

      {#if focusNode}
        <g class="rings" style="transform: translate({focusNode.x}px, {focusNode.y}px)">
          <circle r="95" />
          <circle r="190" class="dash" />
          <circle r="285" class="dash" />
          {#each ticks as a, i (i)}
            <line x1={285 * Math.cos(a)} y1={285 * Math.sin(a)} x2={(i % 3 ? 291 : 298) * Math.cos(a)} y2={(i % 3 ? 291 : 298) * Math.sin(a)} />
          {/each}
          <text x="98" y="-6">1-hop</text>
          <text x="193" y="-6">2-hop</text>
        </g>
      {/if}

      {#each lay.edges as e (e.key)}
        <path class="edge {e.kind}" d={e.d} marker-end={e.kind === 'distant' ? undefined : `url(#tp-arrow-${e.kind})`} />
      {/each}

      {#each lay.nodes as n (n.key)}
        {#if n.kind === 'sealed'}
          <SealedPlate node={n} onactivate={go} />
        {:else if n.kind === 'bedrock'}
          <BedrockTab node={n} />
        {:else}
          <HexCell node={n} onactivate={go} />
        {/if}
      {/each}

      {#each lay.overflow as o (o.column)}
        <text class="more" x={o.column === 'right' ? lay.width - 12 : o.x} y={o.y} text-anchor={o.column === 'right' ? 'end' : 'middle'}>+{o.count} more</text>
      {/each}
    </svg>
  {/if}

  <div class="legend mono" aria-hidden="true">
    <span data-hint="legend-call"><i class="call"></i>call</span>
    <span data-hint="sealed"><i class="sealed"></i>sealed cell</span>
    <span data-hint="bedrock"><i class="bedrock"></i>runtime</span>
    <span class="cell" data-hint="cell">⬡ your cell</span>
  </div>
</section>

<style>
  .stage { position: relative; min-width: 0; min-height: 0; overflow: hidden; background: var(--tp-stage-bg); }
  svg { position: absolute; inset: 0; display: block; }
  .stage:not(.ready) :global(.node), .stage:not(.ready) :global(.tab) { transition: none; }
  .ghead { position: absolute; left: var(--tp-space-5); top: var(--tp-space-4); z-index: 1; display: flex; gap: var(--tp-space-3); align-items: center; }
  .ghead b { color: var(--tp-focus); font-weight: 600; }
  .hops { margin-left: var(--tp-space-4); padding: 2px 8px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius); color: var(--tp-text-2); letter-spacing: inherit; text-transform: inherit; }
  .hops:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .rings circle { fill: none; stroke: var(--tp-ring); }
  .rings circle.dash { stroke-dasharray: 2 5; }
  .rings line { stroke: var(--tp-ring); }
  .rings text { fill: var(--tp-decor); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .edge { fill: none; stroke-width: var(--tp-edge-call-w); }
  .edge.call { stroke: var(--tp-call); }
  .edge.sealed { stroke: var(--tp-sealed); stroke-dasharray: var(--tp-edge-seal-dash); }
  .edge.bedrock { stroke: var(--tp-bedrock); stroke-dasharray: 1 3; }
  .edge.distant { stroke: var(--tp-cell-distant); }
  .arrow.call path { fill: var(--tp-call); }
  .arrow.sealed path { fill: var(--tp-sealed); }
  .arrow.bedrock path { fill: var(--tp-bedrock); }
  .hatch-line { stroke: var(--tp-sealed-strong); stroke-width: 2; opacity: 0.5; }
  .more { fill: var(--tp-text-muted); font: var(--tp-fs-xs) var(--tp-font-mono); }
  .legend {
    position: absolute; left: var(--tp-space-5); bottom: var(--tp-space-4);
    display: grid; grid-template-columns: auto auto; gap: 4px 18px; padding: 8px 12px;
    font-size: var(--tp-fs-xs); color: var(--tp-text-2);
    background: var(--tp-panel); border: var(--tp-line) solid var(--tp-divider); border-radius: var(--tp-radius);
  }
  .legend i { display: inline-block; width: 22px; vertical-align: middle; margin-right: 6px; border-top: 1.5px solid; }
  .legend i.call { border-color: var(--tp-call); }
  .legend i.sealed { border-top-style: dashed; border-color: var(--tp-sealed); }
  .legend i.bedrock { border-top-style: dotted; border-color: var(--tp-bedrock); }
  .legend .cell { color: var(--tp-cell); }
</style>
