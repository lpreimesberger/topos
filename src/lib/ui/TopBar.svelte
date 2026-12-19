<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { rootPath } from '../graph/neighborhood'
  import { signatureBadge } from '../app/format'

  let { onOpen }: { onOpen: (f: File) => void } = $props()
  let input: HTMLInputElement

  const trail = $derived(app.model && app.focusId ? rootPath(app.model, app.focusId) : [])
  // Collapse long trails: first, …, last two.
  const crumbs = $derived(trail.length > 4 ? [trail[0], null, ...trail.slice(-2)] : trail)
  const prov = $derived(app.model?.doc.bundle?.provenance_status)
  const sig = $derived(signatureBadge(app.model?.doc.bundle?.signature_status))
  const counts = $derived(
    app.model ? `${app.model.cells.length} CELLS · ${app.model.cells.filter((c) => c.tier === 'sealed').length} SEALED` : '',
  )
</script>

<header class="top">
  <div class="logo">
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <polygon points="17.8,14.5 10,19 2.2,14.5 2.2,5.5 10,1 17.8,5.5" />
      <circle cx="10" cy="10" r="2.4" />
    </svg>
    Binaric <span>Topos</span>
  </div>
  <nav class="crumbs mono" aria-label="Call path">
    <span class="src">{app.sourceLabel}</span>
    {#each crumbs as c, i (c?.id ?? `gap${i}`)}
      <span class="sep" aria-hidden="true">›</span>
      {#if c === null}
        <span class="gap">…</span>
      {:else if c.id === app.focusId}
        <span class="on" aria-current="page">{c.name}</span>
      {:else}
        <button onclick={() => app.go(c.id)}>{c.name}</button>
      {/if}
    {/each}
  </nav>
  <span class="grow"></span>
  <span class="chip {sig.tone}" data-hint="signature">{sig.tone === 'ok' ? '● ' : ''}{sig.text}</span>
  {#if prov === 'unverified' || prov === 'invalid'}
    <span class="chip {prov === 'invalid' ? 'danger' : 'warn'}" data-hint="provenance-{prov}">PROVENANCE {prov.toUpperCase()}</span>
  {/if}
  {#if counts}<span class="chip" data-hint="bundle-counts">{counts}</span>{/if}
  <button class="chip open" data-hint="open-graph" onclick={() => input.click()}>OPEN GRAPH</button>
  <input
    bind:this={input}
    type="file"
    accept=".json,application/json"
    hidden
    onchange={(e) => {
      const f = (e.currentTarget as HTMLInputElement).files?.[0]
      if (f) onOpen(f)
    }}
  />
</header>

<style>
  .top {
    grid-column: 1 / -1;
    display: flex; align-items: center; gap: var(--tp-space-5);
    padding: 0 var(--tp-space-5);
    background: var(--tp-bar);
    border-bottom: var(--tp-line) solid var(--tp-divider);
    white-space: nowrap; overflow: hidden;
  }
  .logo { display: flex; align-items: center; gap: var(--tp-space-3); font-weight: 600; letter-spacing: .04em; }
  .logo span { color: var(--tp-text-muted); font-weight: 400; }
  .logo polygon { fill: none; stroke: var(--tp-focus); stroke-width: 1.6; }
  .logo circle { fill: var(--tp-focus); }
  .crumbs { display: flex; align-items: center; gap: var(--tp-space-3); font-size: var(--tp-fs-sm); color: var(--tp-text-muted); min-width: 0; overflow: hidden; }
  .crumbs button:hover { color: var(--tp-text); }
  .on { color: var(--tp-on-focus); background: var(--tp-focus); padding: 3px 8px; border-radius: var(--tp-radius); }
  .grow { flex: 1; }
  .chip {
    font: var(--tp-fs-xs) var(--tp-font-mono); letter-spacing: .06em;
    padding: 3px 8px; border: var(--tp-line) solid var(--tp-control-border);
    border-radius: var(--tp-radius); color: var(--tp-text-2);
  }
  .chip.ok { color: var(--tp-ok); border-color: var(--tp-ok); }
  .chip.warn { color: var(--tp-warn); border-color: var(--tp-warn); }
  .chip.danger { color: var(--tp-danger); border-color: var(--tp-danger); }
  .chip.muted { color: var(--tp-text-muted); }
  .open:hover { color: var(--tp-text); border-color: var(--tp-focus); }
</style>
