<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { provenanceFlag } from '../graph/model'
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import type { PortJson } from '../graph/schema'

  let { cell }: { cell: Cell } = $props()

  const body = $derived(cell.raw.regions.find((r) => r.id === cell.raw.body_region))
  const portName = (p: PortJson, i: number) => p.name ?? cell.raw.var_names?.region_args?.[`${cell.raw.body_region}:${i}`] ?? `#${i}`
  const cellsOf = (ids: string[]) => ids.map((id) => app.model!.byId.get(id)!)
</script>

{#snippet portRow(p: PortJson, name: string)}
  <li><span class="pname">{name}</span> <span class="ptype" class:linear={p.is_linear} data-hint={p.is_linear ? 'linear' : undefined}>{p.type}</span></li>
{/snippet}

<div class="ports mono">
  <h3 class="label" data-hint="ports-in">In</h3>
  <ul>{#each body?.args ?? [] as p, i (i)}{@render portRow(p, portName(p, i))}{/each}</ul>
  <h3 class="label" data-hint="ports-out">Out</h3>
  <ul>{#each body?.results ?? [] as p, i (i)}{@render portRow(p, `→ ${i}`)}{/each}</ul>

  <h3 class="label" data-hint="ports-callers">Called by · {cell.callers.length}</h3>
  <ul>{#each cellsOf(cell.callers) as c (c.id)}<li><button onclick={() => app.go(c.id)}>{c.name}</button></li>{/each}</ul>
  <h3 class="label" data-hint="ports-calls">Calls · {cell.callees.length}</h3>
  <ul>
    {#each cellsOf(cell.callees) as c (c.id)}
      <li><button class:sealed={c.tier === 'sealed'} onclick={() => app.go(c.id)}>{c.name}</button>{#if c.tier === 'sealed'} <span class="tag">SEALED{provenanceFlag(c) ? ` · ${provenanceFlag(c)}` : ''}</span>{/if}</li>
    {/each}
  </ul>
  <h3 class="label" data-hint="ports-runtime">Runtime · {cell.bedrock.length}</h3>
  <ul>{#each cell.bedrock as r (r.baseId)}<li class="br"><span>{r.baseId}</span> <span class="ptype" data-hint="cap-law">{r.capLaw}</span></li>{/each}</ul>
</div>

<style>
  .ports { padding: var(--tp-space-3) var(--tp-space-5); overflow-y: auto; font-size: var(--tp-fs-sm); }
  h3 { margin: var(--tp-space-4) 0 var(--tp-space-2); font-weight: 400; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .pname { color: var(--tp-text); }
  .ptype { color: var(--tp-text-muted); }
  .linear { color: var(--tp-linear); text-decoration: underline dotted; text-underline-offset: 3px; }
  button { color: var(--tp-focus); }
  button:hover { text-decoration: underline; }
  button.sealed { color: var(--tp-sealed); }
  .tag { color: var(--tp-sealed); font-size: var(--tp-fs-2xs); letter-spacing: 1px; }
  .br { color: var(--tp-bedrock); }
</style>
