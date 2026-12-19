<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import { buildReadout } from '../readout/readout'

  let { cell }: { cell: Cell } = $props()

  const bands = $derived(app.model ? buildReadout(cell, app.model).bands : [])
  const body = $derived(cell.raw.regions.find((r) => r.role === 'body'))

  function reveal(line: number) {
    app.revealLine = line
    app.inspectorTab = 'readout'
  }
</script>

<ul class="regions mono">
  {#if body?.sexpr_span}
    <li><button onclick={() => reveal(1)}>body r{body.id} · lines {body.sexpr_span.start_line}–{body.sexpr_span.end_line}</button></li>
  {/if}
  {#each bands as b (b.regionId)}
    <li style="padding-left: calc({b.depth + 1} * 14px)">
      <button onclick={() => reveal(b.fromLine)}>{b.glyph} {b.role} r{b.regionId} · lines {b.fromLine}–{b.toLine}</button>
    </li>
  {/each}
</ul>

<style>
  .regions { list-style: none; margin: 0; padding: var(--tp-space-3) var(--tp-space-5); overflow-y: auto; font-size: var(--tp-fs-sm); display: grid; gap: 2px; }
  button { color: var(--tp-text-2); text-align: left; }
  button:hover { color: var(--tp-focus); }
</style>
