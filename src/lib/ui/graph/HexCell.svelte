<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'

  let { node, onactivate }: { node: LaidNode; onactivate: (id: string) => void } = $props()

  const r = $derived(node.w / 2)
  const angles = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6)
  const hex = (rad: number) => angles.map((a) => `${(rad * Math.cos(a)).toFixed(1)},${(rad * Math.sin(a)).toFixed(1)}`).join(' ')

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
  class="node {node.kind}"
  style="transform: translate({node.x}px, {node.y}px)"
  data-key={node.key}
  role="button"
  tabindex="0"
  aria-label="{node.label}, {node.sub}"
  onclick={activate}
  onkeydown={onKey}
>
  <title>{node.title}</title>
  {#if node.isRoot}<polygon class="notch" points={hex(r + 5)} />{/if}
  <polygon class="body" points={hex(r)} />
  <polygon class="inner" points={hex(r * 0.62)} />
  {#each angles as a (a)}
    <line class="spoke" x1="0" y1="0" x2={r * Math.cos(a)} y2={r * Math.sin(a)} />
  {/each}
  <text class="name" y={r + 16} text-anchor="middle">{node.label}</text>
  {#if node.kind === 'focus'}
    <g class="tag" transform="translate(0,{r + 24})">
      <rect x="-44" y="0" width="88" height="18" rx="3" />
      <text y="13" text-anchor="middle">ACTIVE CELL</text>
    </g>
  {:else if !node.compact}
    <text class="sub" y={r + 29} text-anchor="middle">{node.sub}{node.stub ? ` · +${node.stub}` : ''}</text>
  {/if}
</g>

<style>
  .node { cursor: pointer; transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-panel); stroke: var(--tp-cell); stroke-width: 1.2; transition: stroke var(--tp-dur-fast); }
  .inner, .spoke { fill: none; stroke: var(--tp-cell); opacity: 0.35; }
  .notch { fill: none; stroke: var(--tp-cell); stroke-dasharray: 3 5; opacity: 0.7; }
  .focus .body { stroke: var(--tp-focus); stroke-width: 1.8; filter: drop-shadow(var(--tp-glow)); }
  .distant .body, .distant .inner, .distant .spoke { stroke: var(--tp-cell-distant); }
  .name { fill: var(--tp-text); font: 11.5px var(--tp-font-mono); }
  .focus .name { font-size: 13px; }
  .distant .name { fill: var(--tp-text-muted); }
  .sub { fill: var(--tp-text-muted); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .tag rect { fill: var(--tp-panel); stroke: var(--tp-focus); }
  .tag text { fill: var(--tp-focus); font: 9.5px var(--tp-font-mono); letter-spacing: 1px; }
  .node:hover .body, .node:focus-visible .body { stroke: var(--tp-focus); stroke-width: 2.5; }
  /* Phosphor: focus is shown by inverted fill (MASTER.md §8). */
  :global([data-theme='phosphor']) .focus .body { fill: var(--tp-focus); }
  :global([data-theme='phosphor']) .focus .inner,
  :global([data-theme='phosphor']) .focus .spoke { stroke: var(--tp-on-focus); }
</style>
