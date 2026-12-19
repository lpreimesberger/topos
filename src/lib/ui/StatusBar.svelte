<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { opCounts } from '../app/format'

  const counts = $derived(app.focus ? opCounts(app.focus) : null)
  const effects = $derived.by(() => {
    const r = app.focus?.raw
    if (!r) return ''
    const names = r.derived_effects === null ? r.declared_effect_names : r.derived_effect_names
    return names.join('·') || 'pure'
  })
  const bundleId = $derived(app.model?.doc.bundle?.bundle_id ?? '')
</script>

<footer class="status mono">
  <span class="mode" title="Editing arrives in the editor phase">READ-ONLY</span>
  <span>schema v{app.model?.doc.schema_version ?? '—'}</span>
  {#if counts}<span>θ {counts.theta} · γ {counts.gamma} · μ {counts.match} · bedrock {counts.bedrock} · ops {counts.total}</span>{/if}
  <span class="grow"></span>
  {#if effects}<span>effects {effects}</span>{/if}
  {#if bundleId}<span title={bundleId}>bundle {bundleId.slice(0, 8)}…{bundleId.slice(-4)}</span>{/if}
  <button class="theme" onclick={() => app.toggleTheme()} aria-label="Toggle theme">THEME {app.theme.toUpperCase()}</button>
</footer>

<style>
  .status {
    grid-column: 1 / -1;
    display: flex; align-items: center; gap: var(--tp-space-6);
    padding: 0 var(--tp-space-5);
    font-size: var(--tp-fs-xs); color: var(--tp-text-muted);
    background: var(--tp-bar); border-top: var(--tp-line) solid var(--tp-divider);
    white-space: nowrap; overflow: hidden;
  }
  .mode { color: var(--tp-bg); background: var(--tp-ok); padding: 2px 8px; border-radius: var(--tp-radius-sm); font-weight: 700; }
  .grow { flex: 1; }
  .theme:hover { color: var(--tp-text); }
</style>
