<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from './lib/app/state.svelte'
  import TopBar from './lib/ui/TopBar.svelte'
  import CellIndex from './lib/ui/CellIndex.svelte'
  import Stage from './lib/ui/Stage.svelte'
  import Inspector from './lib/ui/Inspector.svelte'
  import StatusBar from './lib/ui/StatusBar.svelte'
  import Hints from './lib/ui/Hints.svelte'

  let dragging = $state(false)

  async function loadUrl(url: string) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      app.load(await res.text(), url.split('/').pop() ?? url)
    } catch (e) {
      app.error = `Could not fetch ${url}: ${(e as Error).message}`
    }
  }

  async function loadFile(file: File) {
    try {
      app.load(await file.text(), file.name)
    } catch (e) {
      app.error = `Could not read ${file.name}: ${(e as Error).message}`
    }
  }

  onMount(() => {
    const onHash = () => app.syncFromHash()
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onHash)
    loadUrl(new URLSearchParams(location.search).get('graph') ?? 'samples/bhttpd.graph.json')
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onHash)
    }
  })

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, .cm-editor')) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === '[') app.back()
    else if (e.key === ']') history.forward()
    else if (e.key === 'm') app.setMode(app.mode === 'map' ? 'hood' : 'map')
    else if (e.key === '/') {
      e.preventDefault()
      document.getElementById('cell-search')?.focus()
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    dragging = false
    const f = e.dataTransfer?.files[0]
    if (f) loadFile(f)
  }
</script>

<svelte:window
  onkeydown={onKey}
  ondragover={(e) => { e.preventDefault(); dragging = true }}
  ondragleave={() => (dragging = false)}
  ondrop={onDrop}
/>

<div class="shell" class:dragging>
  <TopBar onOpen={loadFile} />
  {#if app.error}
    <div class="msg error" role="alert"><span class="label">Graph error</span> {app.error}</div>
  {:else if !app.model}
    <div class="msg label">Loading graph…</div>
  {:else}
    <CellIndex />
    <Stage />
    <Inspector />
  {/if}
  <StatusBar />
  <Hints />
</div>

<style>
  .shell {
    display: grid;
    height: 100%;
    grid-template-columns: var(--tp-rail-w) minmax(0, 1fr) var(--tp-inspector-w);
    grid-template-rows: var(--tp-topbar-h) minmax(0, 1fr) var(--tp-status-h);
  }
  .msg { grid-column: 1 / -1; display: grid; place-content: center; gap: var(--tp-space-3); text-align: center; }
  .error { color: var(--tp-danger); font-family: var(--tp-font-mono); }
  .dragging { outline: 2px dashed var(--tp-focus); outline-offset: -6px; }
  @media (max-width: 1100px) {
    .shell {
      grid-template-columns: var(--tp-rail-w) minmax(0, 1fr);
      grid-template-rows: var(--tp-topbar-h) minmax(0, 1fr) 45vh var(--tp-status-h);
    }
  }
</style>
