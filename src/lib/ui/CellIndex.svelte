<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { packageFlag } from '../graph/model'
  import { app } from '../app/state.svelte'
  import { groupIndex, type IndexRow } from '../app/index-groups'
  import Lock from './icons/Lock.svelte'

  let query = $state('')
  let rail: HTMLElement
  const g = $derived(app.model ? groupIndex(app.model, query) : null)

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = [...rail.querySelectorAll<HTMLButtonElement>('button.row')]
    const i = rows.indexOf(document.activeElement as HTMLButtonElement)
    const next = rows[e.key === 'ArrowDown' ? i + 1 : Math.max(0, i - 1)] ?? rows[0]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }
</script>

{#snippet rowButton(r: IndexRow)}
  <li>
    <button
      class="row"
      class:sealed={r.tier === 'sealed'}
      aria-current={r.id === app.focusId ? 'true' : undefined}
      onclick={() => app.go(r.id)}
    >
      {#if r.tier === 'sealed'}<Lock size={11} />{/if}
      <span class="name">{r.name}</span>
      {#if r.hint}<span class="hint">{r.hint}</span>{/if}
    </button>
  </li>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav class="rail" bind:this={rail} onkeydown={onKey} aria-label="Cell index">
  <input id="cell-search" class="search mono" type="search" placeholder="Search cells  /" bind:value={query} />
  {#if g}
    <div class="scroll">
      <h2 class="label" data-hint="index-roots">Roots · {g.counts.roots}</h2>
      <ul>{#each g.roots as r (r.id)}{@render rowButton(r)}{/each}</ul>

      <h2 class="label" data-hint="index-cells">Cells · {g.counts.local}</h2>
      <ul>{#each g.local as r (r.id)}{@render rowButton(r)}{/each}</ul>

      <h2 class="label" data-hint="index-sealed">Sealed · {g.counts.sealed}</h2>
      {#each g.sealed as p (p.key)}
        {@const flag = packageFlag(app.model?.packages.get(p.key) ?? [])}
        <h3 class="pkg mono">{p.key}{#if flag} <span class="flag {flag.toLowerCase()}" data-hint="provenance-{flag.toLowerCase()}">{flag}</span>{/if}</h3>
        <ul>{#each p.rows as r (r.id)}{@render rowButton(r)}{/each}</ul>
      {/each}

      <h2 class="label" data-hint="index-bedrock">Bedrock · {g.counts.bedrock}</h2>
      {#each g.bedrock as f (f.family)}
        <details open={query !== ''}>
          <summary class="pkg mono">{f.family}</summary>
          <ul>
            {#each f.refs as r (r.baseId)}
              <li class="br mono" title="{r.contractId} · {r.capLaw}">
                <span class="name">{r.op}</span><span class="hint">{r.effect}</span>
              </li>
            {/each}
          </ul>
        </details>
      {/each}
    </div>
  {/if}
</nav>

<style>
  .rail {
    display: flex; flex-direction: column; min-height: 0;
    background: var(--tp-panel); border-right: var(--tp-line) solid var(--tp-divider);
  }
  .search {
    margin: var(--tp-space-4) var(--tp-space-3) var(--tp-space-2);
    padding: 6px 8px; font-size: var(--tp-fs-sm);
    background: var(--tp-bg); color: var(--tp-text);
    border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius);
  }
  .search::placeholder { color: var(--tp-text-muted); }
  .scroll { overflow-y: auto; padding: 0 var(--tp-space-3) var(--tp-space-5); }
  h2 { margin: var(--tp-space-4) var(--tp-space-2) var(--tp-space-2); font-weight: 400; }
  .pkg { margin: var(--tp-space-3) var(--tp-space-2) var(--tp-space-1); font-size: var(--tp-fs-xs); font-weight: 400; color: var(--tp-sealed); cursor: default; }
  summary.pkg { color: var(--tp-bedrock); cursor: pointer; }
  ul { list-style: none; margin: 0; padding: 0; }
  .row, .br {
    display: flex; align-items: center; gap: var(--tp-space-2); width: 100%;
    padding: 4px 8px; border-radius: var(--tp-radius);
    font: var(--tp-fs-sm) var(--tp-font-mono); color: var(--tp-text-2); text-align: left;
    white-space: nowrap;
  }
  .row:hover { background: var(--tp-raised); color: var(--tp-text); }
  .row[aria-current='true'] { background: var(--tp-selected); color: var(--tp-focus); box-shadow: inset 2px 0 0 var(--tp-focus); }
  .row.sealed { color: var(--tp-sealed); }
  .flag { margin-left: 6px; font-size: var(--tp-fs-2xs); letter-spacing: .06em; }
  .flag.unverified { color: var(--tp-warn); }
  .flag.invalid { color: var(--tp-danger); }
  .br { color: var(--tp-bedrock); }
  .name { flex: 0 0 auto; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .hint {
    flex: 0 1 auto; min-width: 0; margin-left: auto; padding-left: var(--tp-space-3);
    overflow: hidden; text-overflow: ellipsis;
    font-size: var(--tp-fs-xs); color: var(--tp-text-muted);
  }
</style>
