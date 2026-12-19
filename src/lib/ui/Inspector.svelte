<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { app, type InspectorTab } from '../app/state.svelte'
  import { linearTypes, opCounts } from '../app/format'
  import Readout from './Readout.svelte'
  import PortsTab from './PortsTab.svelte'
  import RegionsTab from './RegionsTab.svelte'
  import Lock from './icons/Lock.svelte'
  import { provenanceFlag } from '../graph/model'

  const cell = $derived(app.focus)
  const counts = $derived(cell ? opCounts(cell) : null)
  const linear = $derived(cell ? linearTypes(cell) : [])
  const effects = $derived(cell ? (cell.raw.derived_effects === null ? cell.raw.declared_effect_names : cell.raw.derived_effect_names) : [])
  const origin = $derived(cell?.raw.origin)
  const flag = $derived(cell ? provenanceFlag(cell) : null)
  const TABS: { id: InspectorTab; label: string }[] = [
    { id: 'readout', label: 'READOUT' },
    { id: 'sexpr', label: 'S-EXPR' },
    { id: 'ports', label: 'PORTS' },
    { id: 'regions', label: 'REGIONS' },
  ]
</script>

<aside class="insp" aria-label="Inspector">
  {#if cell && counts}
    <header class="ih">
      <h2 class="title mono">{#if cell.tier === 'sealed'}<Lock size={13} /> {/if}{cell.name}</h2>
      <div class="meta mono"><span data-hint="hash" data-hint-detail={cell.id}>#{cell.shortHash}</span> · <span data-hint="regions">{cell.raw.regions.length} regions</span> · <span data-hint="ops">{counts.total} ops</span>{#if cell.hasLoop} · <span data-hint="loop">loop</span>{/if}</div>
      {#if origin}
        <div class="origin mono" data-hint="sealed">
          SEALED {origin.package}@{origin.seq} · {origin.license} · author {origin.author_fingerprint.slice(0, 12)}
          {#if flag}<span class="flag {flag.toLowerCase()}" data-hint="provenance-{flag.toLowerCase()}">{flag}</span>{/if}
        </div>
      {/if}
      <div class="chips">
        <span class="chip eff" data-hint="effects" data-hint-effects={effects.join(' ') || 'pure'}>EFFECTS {effects.join(' ') || 'pure'}</span>
        {#if linear.length}<span class="chip lin" data-hint="linear">LINEAR {linear.join(' ')}</span>{/if}
        {#if cell.isRoot}<span class="chip" data-hint="root">ROOT</span>{/if}
      </div>
    </header>

    <div class="tabs" role="tablist">
      {#each TABS as t (t.id)}
        <button role="tab" data-hint="tab-{t.id}" aria-selected={app.inspectorTab === t.id} onclick={() => (app.inspectorTab = t.id)}>{t.label}</button>
      {/each}
    </div>

    <div class="panel" role="tabpanel">
      {#if app.inspectorTab === 'readout'}
        <Readout {cell} decorated={true} />
      {:else if app.inspectorTab === 'sexpr'}
        <Readout {cell} decorated={false} />
      {:else if app.inspectorTab === 'ports'}
        <PortsTab {cell} />
      {:else}
        <RegionsTab {cell} />
      {/if}
    </div>
  {/if}
</aside>

<style>
  .insp {
    display: flex; flex-direction: column; min-width: 0; min-height: 0;
    background: var(--tp-panel); border-left: var(--tp-line) solid var(--tp-divider);
  }
  @media (max-width: 1100px) {
    .insp { grid-column: 1 / -1; border-left: 0; border-top: var(--tp-line) solid var(--tp-divider); }
  }
  .ih { padding: var(--tp-space-4) var(--tp-space-5) var(--tp-space-3); }
  .title { margin: 0; font-size: var(--tp-fs-lg); font-weight: 500; color: var(--tp-focus); display: flex; align-items: center; gap: 6px; overflow-wrap: anywhere; }
  .meta { margin-top: 2px; font-size: var(--tp-fs-xs); color: var(--tp-text-muted); }
  .origin { margin-top: 4px; font-size: var(--tp-fs-xs); color: var(--tp-sealed); }
  .flag { margin-left: 6px; padding: 0 5px; border: var(--tp-line) solid currentColor; border-radius: var(--tp-radius-sm); letter-spacing: .06em; }
  .flag.unverified { color: var(--tp-warn); }
  .flag.invalid { color: var(--tp-danger); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: var(--tp-space-3); }
  .chip { font: var(--tp-fs-xs) var(--tp-font-mono); padding: 3px 8px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius); color: var(--tp-text-2); }
  .chip.eff { color: var(--tp-call); border-color: var(--tp-call); }
  .chip.lin { color: var(--tp-linear); border-color: var(--tp-linear); border-style: dashed; }
  .tabs { display: flex; gap: 2px; padding: 0 var(--tp-space-5); border-bottom: var(--tp-line) solid var(--tp-divider); }
  .tabs button { padding: 6px 10px; font: var(--tp-fs-xs) var(--tp-font-mono); letter-spacing: .1em; color: var(--tp-text-muted); }
  .tabs button[aria-selected='true'] { color: var(--tp-text); box-shadow: inset 0 -2px 0 var(--tp-focus); }
  .panel { flex: 1; min-height: 0; display: flex; flex-direction: column; }
</style>
