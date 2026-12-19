<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import type { DockFamily } from '../../map/territories'

  let { families, pressed, onpress }: { families: DockFamily[]; pressed: string | null; onpress: (family: string | null) => void } =
    $props()
</script>

{#if families.length}
  <nav class="dock" aria-label="Runtime families">
    <div class="label head" data-hint="runtime-families">Runtime</div>
    {#each families as f (f.family)}
      <button
        class="tab mono"
        aria-pressed={pressed === f.family}
        title="{f.family}: {f.count} uses in {f.cells.length} cells"
        onclick={() => onpress(pressed === f.family ? null : f.family)}
      >
        <span class="name">{f.label}</span>
        <span class="count">×{f.count}</span>
      </button>
    {/each}
  </nav>
{/if}

<style>
  .dock {
    position: absolute; right: var(--tp-space-4); top: var(--tp-space-4); bottom: var(--tp-space-4);
    display: flex; flex-direction: column; gap: var(--tp-space-2); width: 96px; overflow-y: auto; z-index: 2;
  }
  .head { text-align: center; color: var(--tp-text-2); padding-bottom: var(--tp-space-1); }
  .tab {
    display: grid; justify-items: center; padding: 4px 6px 4px 12px;
    background: var(--tp-panel); color: var(--tp-bedrock); font-size: var(--tp-fs-xs);
    border: var(--tp-line) solid var(--tp-bedrock); border-radius: var(--tp-radius-sm);
    clip-path: polygon(8px 0, 100% 0, 100% 100%, 8px 100%, 0 50%);
  }
  .count { color: var(--tp-text-muted); font-size: var(--tp-fs-2xs); }
  .tab:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .tab[aria-pressed='true'] { background: var(--tp-focus); border-color: var(--tp-focus); color: var(--tp-on-focus); }
  .tab[aria-pressed='true'] .count { color: var(--tp-on-focus); }
</style>
