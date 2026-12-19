<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { app } from '../app/state.svelte'
  import Neighborhood from './Neighborhood.svelte'
  import BundleMap from './map/BundleMap.svelte'
</script>

<div class="stage-shell">
  <div class="modes label" role="group" aria-label="Stage mode">
    <button data-hint="mode-hood" data-hint-detail="Shortcut: m" aria-pressed={app.mode === 'hood'} onclick={() => app.setMode('hood')}>Neighborhood</button>
    <button data-hint="mode-map" data-hint-detail="Shortcut: m" aria-pressed={app.mode === 'map'} onclick={() => app.setMode('map')}>Bundle map</button>
  </div>
  <div class="body">
    {#if app.mode === 'map'}
      <BundleMap />
    {:else}
      <Neighborhood />
    {/if}
  </div>
</div>

<style>
  .stage-shell { display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; min-height: 0; background: var(--tp-stage-bg); }
  .modes { display: flex; gap: var(--tp-space-2); padding: var(--tp-space-2) var(--tp-space-5); border-bottom: var(--tp-line) solid var(--tp-divider); }
  .modes button {
    padding: 3px 10px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius-sm);
    color: var(--tp-text-muted); letter-spacing: inherit; text-transform: inherit; font: inherit;
  }
  .modes button:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .modes button[aria-pressed='true'] { background: var(--tp-focus); border-color: var(--tp-focus); color: var(--tp-on-focus); }
  .body { display: grid; min-width: 0; min-height: 0; }
</style>
