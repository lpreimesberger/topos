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
  <span class="mode" data-hint="read-only">READ-ONLY</span>
  <span data-hint="schema">schema v{app.model?.doc.schema_version ?? '—'}</span>
  {#if counts}<span><span data-hint="count-theta">θ {counts.theta}</span> · <span data-hint="count-gamma">γ {counts.gamma}</span> · <span data-hint="count-match">μ {counts.match}</span> · <span data-hint="count-bedrock">bedrock {counts.bedrock}</span> · <span data-hint="ops">ops {counts.total}</span></span>{/if}
  <span class="grow"></span>
  {#if effects}<span data-hint="effects" data-hint-effects={effects}>effects {effects}</span>{/if}
  {#if bundleId}<span data-hint="bundle-id" data-hint-detail={bundleId}>bundle {bundleId.slice(0, 8)}…{bundleId.slice(-4)}</span>{/if}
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
