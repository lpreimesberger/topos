<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'
  import { trunc } from '../../app/format'

  let { node, onactivate }: { node: LaidNode; onactivate: (id: string) => void } = $props()

  const x0 = $derived(-node.w / 2)
  const y0 = $derived(-node.h / 2)

  function activate() {
    if (node.cellId) onactivate(node.cellId)
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      activate()
    }
  }
</script>

<g
  class="node plate"
  class:compact={node.compact}
  style="transform: translate({node.x}px, {node.y}px)"
  data-key={node.key}
  role="button"
  tabindex="0"
  aria-label="{node.label}, sealed, {node.sub}"
  onclick={activate}
  onkeydown={onKey}
>
  <title>{node.title}</title>
  <rect class="body" x={x0} y={y0} width={node.w} height={node.h} rx="6" />
  <rect class="hatch" x={x0} y={y0} width={node.w} height={node.h} rx="6" fill="url(#tp-hatch)" />
  <rect class="double" x={x0 + 3} y={y0 + 3} width={node.w - 6} height={node.h - 6} rx="4" />
  <g class="lock" transform="translate({x0 + 9},{node.compact ? -8 : y0 + 10}) scale(1.3)">
    <rect x="2" y="5.5" width="8" height="6" rx="1" />
    <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" />
  </g>
  {#if node.compact}
    <text class="name" x={x0 + 28} y="-1">{trunc(node.label, 11)}</text>
    <text class="badge-text" class:warn={node.flag === 'UNVERIFIED'} class:danger={node.flag === 'INVALID'} x={x0 + 28} y="12">{node.flag ?? 'SEALED'}</text>
  {:else}
    <text class="name" x={x0 + 28} y={y0 + 20}>{trunc(node.label, 11)}</text>
    <text class="sub" x={x0 + 28} y={y0 + 34}>{trunc(node.sub, 14)}</text>
    <g class="badge" class:warn={node.flag === 'UNVERIFIED'} class:danger={node.flag === 'INVALID'} transform="translate({x0 + 28},{y0 + 42})">
      <rect width={node.flag === 'UNVERIFIED' ? 78 : 52} height="15" rx="2" />
      <text x={node.flag === 'UNVERIFIED' ? 39 : 26} y="11" text-anchor="middle">{node.flag ?? 'SEALED'}</text>
    </g>
  {/if}
</g>

<style>
  .node { cursor: pointer; transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-sealed-plate-0); stroke: var(--tp-sealed-strong); stroke-opacity: 0.55; }
  .hatch, .double { opacity: 0; pointer-events: none; }
  .double { fill: none; stroke: var(--tp-sealed-strong); }
  .lock rect { fill: var(--tp-sealed); }
  .lock path { fill: none; stroke: var(--tp-sealed); stroke-width: 1.4; }
  .name { fill: var(--tp-text); font: 11.5px var(--tp-font-mono); }
  .sub { fill: var(--tp-text-muted); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .badge rect { fill: none; stroke: var(--tp-sealed-strong); }
  .badge text, .badge-text { fill: var(--tp-sealed); font: 9px var(--tp-font-mono); letter-spacing: 1px; }
  .badge.warn rect { stroke: var(--tp-warn); }
  .badge.warn text, .badge-text.warn { fill: var(--tp-warn); }
  .badge.danger rect { stroke: var(--tp-danger); }
  .badge.danger text, .badge-text.danger { fill: var(--tp-danger); }
  .node:hover .body, .node:focus-visible .body { stroke: var(--tp-focus); stroke-opacity: 1; stroke-width: 2; }
  /* Phosphor: sealed = hatched fill + double border (MASTER.md §8). */
  :global([data-theme='phosphor']) .hatch, :global([data-theme='phosphor']) .double { opacity: 1; }
</style>
