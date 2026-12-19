<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'
  import { trunc } from '../../app/format'

  let { node }: { node: LaidNode } = $props()

  const pts = $derived.by(() => {
    const l = -node.w / 2, r = node.w / 2, t = -node.h / 2, b = node.h / 2
    return `${l + 8},${t} ${r},${t} ${r},${b} ${l + 8},${b} ${l},0`
  })
</script>

<g class="tab" style="transform: translate({node.x}px, {node.y}px)" data-key={node.key} role="img" aria-label="{node.label}, {node.sub}">
  <title>{node.title}</title>
  <polygon class="body" points={pts} />
  <text class="name" x={-node.w / 2 + 12} y="-1">{trunc(node.label, 12)}</text>
  <text class="sub" x={-node.w / 2 + 12} y="10">{node.sub}</text>
</g>

<style>
  .tab { transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-panel); stroke: var(--tp-bedrock); stroke-opacity: 0.6; }
  .name { fill: var(--tp-bedrock); font: 10.5px var(--tp-font-mono); }
  .sub { fill: var(--tp-text-muted); font: 8.5px var(--tp-font-mono); letter-spacing: 0.5px; }
</style>
