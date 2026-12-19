<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { untrack } from 'svelte'
  import { app } from '../../app/state.svelte'
  import { buildTerritories } from '../../map/territories'
  import { packTerritories, PITCH_X, type PlacedCell } from '../../map/pack'
  import { easeOut, fitAll, fitRect, focusCamera, lerpCamera, panBy, toWorld, viewRect, zoomAt, type Camera } from '../../map/camera'
  import { detailFor, OVERLAY_MAX, visibleCells } from '../../map/lod'
  import { hitTest, type Hit } from '../../map/hit'
  import { drawMap, readColors } from '../../map/draw'
  import { nearestInDirection, type Dir } from '../../stage/nav'
  import { HEX_R, PLATE, type LaidNode } from '../../stage/layout'
  import { packageSub, provenanceFlag } from '../../graph/model'
  import HexCell from '../graph/HexCell.svelte'
  import SealedPlate from '../graph/SealedPlate.svelte'
  import MapDock from './MapDock.svelte'

  let width = $state(0)
  let height = $state(0)
  let host: HTMLElement | undefined = $state()
  let canvas: HTMLCanvasElement | undefined = $state()
  let overlaySvg: SVGSVGElement | undefined = $state()

  const tmap = $derived(app.model ? buildTerritories(app.model) : null)
  const layout = $derived(tmap ? packTerritories(tmap) : null)

  let cam = $state<Camera>({ tx: 0, ty: 0, k: 1 })
  let hoverId = $state<string | null>(null)
  let hoverTerritory = $state<string | null>(null)
  let cursorTerritory = $state<string | null>(null)
  let family = $state<string | null>(null)

  const detail = $derived(detailFor(cam.k))
  const visible = $derived(layout && detail === 'cells' && width ? visibleCells(layout, viewRect(cam, width, height)) : [])
  const overlay = $derived(visible.length > 0 && visible.length <= OVERLAY_MAX)
  const highlight = $derived.by(() => {
    if (!app.model || !tmap) return null
    const h = hoverId ? app.model.byId.get(hoverId) : undefined
    if (h) return new Set([h.id, ...h.callers, ...h.callees])
    const f = family ? tmap.dock.find((d) => d.family === family) : undefined
    return f ? new Set(f.cells) : null
  })
  const summary = $derived(layout ? `${layout.cells.length} cells · ${layout.territories.length} territories` : '')

  // ---- camera placement and flights ----
  let anim = 0
  function durationMs(): number {
    const v = host ? getComputedStyle(host).getPropertyValue('--tp-dur-refocus').trim() : ''
    const n = parseFloat(v)
    if (!Number.isFinite(n)) return 320
    return v.endsWith('ms') ? n : n * 1000
  }
  function fly(to: Camera) {
    cancelAnimationFrame(anim)
    const from = cam
    const dur = durationMs()
    if (dur < 20) {
      cam = to
      return
    }
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur)
      cam = lerpCamera(from, to, easeOut(t))
      if (t < 1) anim = requestAnimationFrame(step)
    }
    anim = requestAnimationFrame(step)
  }
  function flyToTerritory(key: string) {
    const t = layout?.territoryByKey.get(key)
    if (!t) return
    cursorTerritory = key
    fly(fitRect(t, width, height))
  }

  // Place the camera when a layout first has a size; fly when the focus changes from outside the map.
  let placedFor: unknown = null
  let lastFocus: string | null = null
  $effect(() => {
    const L = layout
    const f = app.focusId
    if (!L || !width || !height) return
    untrack(() => {
      if (placedFor !== L) {
        placedFor = L
        lastFocus = f
        cam = (f && focusCamera(L, f, width, height)) || fitAll(L, width, height)
        return
      }
      if (f === lastFocus) return
      lastFocus = f
      const p = f ? L.cellById.get(f) : undefined
      if (!p) return
      const v = viewRect(cam, width, height)
      const inView = detailFor(cam.k) === 'cells' && p.x >= v.x && p.x <= v.x + v.w && p.y >= v.y && p.y <= v.y + v.h
      if (!inView) fly(focusCamera(L, p.id, width, height)!)
    })
  })
  $effect(() => () => cancelAnimationFrame(anim))

  // ---- drawing ----
  $effect(() => {
    if (!canvas || !layout || !app.model || !width || !height) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return // jsdom
    void app.theme // redraw with the new token colors when the theme changes
    const dpr = window.devicePixelRatio || 1
    const bw = Math.round(width * dpr)
    const bh = Math.round(height * dpr)
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawMap(
      ctx,
      layout,
      app.model,
      { cam, vw: width, vh: height, detail, focusId: app.focusId, hoverId, hoverTerritory, cursorTerritory, highlight, overlay },
      readColors(canvas),
    )
  })

  // ---- pointer ----
  let drag: { x: number; y: number; moved: boolean } | null = null
  function hitAt(e: MouseEvent): Hit {
    if (!layout || !host) return null
    const r = host.getBoundingClientRect()
    const [wx, wy] = toWorld(cam, e.clientX - r.left, e.clientY - r.top)
    return hitTest(layout, wx, wy, detail)
  }
  function onWheel(e: WheelEvent) {
    if (!host) return
    e.preventDefault()
    cancelAnimationFrame(anim)
    const r = host.getBoundingClientRect()
    cam = zoomAt(cam, e.clientX - r.left, e.clientY - r.top, Math.pow(1.0015, -e.deltaY))
  }
  function onDown(e: PointerEvent) {
    if (e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, moved: false }
  }
  function onMove(e: PointerEvent) {
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (drag.moved || Math.abs(dx) + Math.abs(dy) > 3) {
        drag.moved = true
        cancelAnimationFrame(anim)
        cam = panBy(cam, dx, dy)
        drag.x = e.clientX
        drag.y = e.clientY
      }
      return
    }
    const h = hitAt(e)
    hoverId = h?.kind === 'cell' ? h.id : null
    hoverTerritory = h?.kind === 'territory' ? h.key : h?.kind === 'cell' ? (layout?.cellById.get(h.id)?.territory ?? null) : null
  }
  function onUp(e: PointerEvent) {
    const d = drag
    drag = null
    if (!d || d.moved) return
    if ((e.target as Element).closest?.('[data-key]')) return // overlay cells handle their own clicks
    const h = hitAt(e)
    if (h?.kind === 'territory') flyToTerritory(h.key)
    else if (h?.kind === 'cell') activate(h.id)
  }
  function onLeave() {
    drag = null
    hoverId = null
    hoverTerritory = null
  }
  function onDbl(e: MouseEvent) {
    const h = hitAt(e)
    if (h?.kind === 'cell') app.go(h.id, 'hood')
  }

  /** First activation selects; activating the selected cell opens it in the neighborhood. */
  function activate(id: string) {
    if (app.focusId === id) app.go(id, 'hood')
    else app.go(id)
  }

  // ---- keyboard ----
  const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
  function zoomCenter(f: number) {
    cancelAnimationFrame(anim)
    cam = zoomAt(cam, width / 2, height / 2, f)
  }
  function onKey(e: KeyboardEvent) {
    if (!layout || !width) return
    const onCell = !!(e.target as Element).closest?.('[data-key]')
    const dir = DIRS[e.key]
    if (e.key === '+' || e.key === '=') zoomCenter(1.25)
    else if (e.key === '-') zoomCenter(0.8)
    else if (e.key === '0') fly(fitAll(layout, width, height))
    else if (e.key === 'Escape') {
      const all = fitAll(layout, width, height)
      if (cam.k > all.k * 1.05) fly(all)
      else app.back()
    } else if (dir && overlay && overlaySvg) {
      const pts = visible.map((c) => ({ key: c.id, x: c.x, y: c.y }))
      const current = (document.activeElement as Element | null)?.closest('[data-key]')?.getAttribute('data-key')
      const next = current ? nearestInDirection(pts, current, dir) : (pts.find((p) => p.key === app.focusId)?.key ?? pts[0]?.key)
      if (next) overlaySvg.querySelector<SVGGElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
    } else if (dir) {
      const pts = layout.territories.map((t) => ({ key: t.key, x: t.x + t.w / 2, y: t.y + t.h / 2 }))
      const here = cursorTerritory ?? (app.focusId ? layout.cellById.get(app.focusId)?.territory : undefined) ?? pts[0]?.key
      cursorTerritory = cursorTerritory && here ? (nearestInDirection(pts, here, dir) ?? here) : (here ?? null)
    } else if (e.key === 'Enter' && !onCell && cursorTerritory) flyToTerritory(cursorTerritory)
    else return
    e.preventDefault()
  }

  // ---- SVG overlay nodes (reuse the neighborhood components) ----
  function overlayNode(p: PlacedCell): LaidNode {
    const c = app.model!.byId.get(p.id)!
    const sealed = c.tier === 'sealed'
    const focus = c.id === app.focusId
    // Map glyphs are smaller than the neighborhood's so the focus tag fits inside one row pitch.
    const s = Math.min(1, cam.k) * 0.8
    const w = sealed ? PLATE.w * s : 2 * HEX_R.cell * s
    const maxChars = Math.max(4, Math.floor((PITCH_X * cam.k) / 7.5))
    const label = c.name.length > maxChars ? `${c.name.slice(0, maxChars - 1)}…` : c.name
    return {
      key: c.id,
      kind: sealed ? 'sealed' : focus ? 'focus' : 'cell',
      column: 'callees',
      x: p.x * cam.k + cam.tx,
      y: p.y * cam.k + cam.ty,
      w,
      h: sealed ? PLATE.compactH * s : w,
      label,
      flag: sealed ? provenanceFlag(c) : null,
      sub: sealed ? packageSub(c) : `depth ${tmap?.depth.get(c.id) ?? 0}`,
      title: c.name,
      cellId: c.id,
      isRoot: c.isRoot,
      stub: 0,
      compact: true,
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="map"
  aria-label="Bundle map"
  bind:this={host}
  bind:clientWidth={width}
  bind:clientHeight={height}
  onwheel={onWheel}
  onpointerdown={onDown}
  onpointermove={onMove}
  onpointerup={onUp}
  onpointerleave={onLeave}
  ondblclick={onDbl}
  onkeydown={onKey}
>
  {#if layout && layout.cells.length === 0}
    <div class="empty label">This graph has no cells</div>
  {:else if layout}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_interactive_element_to_noninteractive_role -->
    <canvas bind:this={canvas} tabindex="0" role="img" aria-label="Bundle map: {layout.cells.length} cells in {layout.territories.length} territories" style="width: {width}px; height: {height}px"></canvas>

    {#if overlay}
      <svg class="overlay" bind:this={overlaySvg} width={width} height={height} role="group" aria-label="Visible cells">
        <defs>
          <pattern id="tp-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line class="hatch-line" x1="0" y1="0" x2="0" y2="6" />
          </pattern>
        </defs>
        {#each visible as p (p.id)}
          {@const n = overlayNode(p)}
          <g class="slot" class:dim={highlight && !highlight.has(p.id)}>
            {#if n.kind === 'sealed'}
              <SealedPlate node={n} onactivate={activate} />
            {:else}
              <HexCell node={n} onactivate={activate} />
            {/if}
          </g>
        {/each}
      </svg>
    {/if}

    <div class="info label mono" aria-hidden="true" data-hint="territories">{summary} · {detail}</div>
    {#if tmap}
      <MapDock families={tmap.dock} pressed={family} onpress={(f) => (family = f)} />
    {/if}
  {/if}
</section>

<style>
  .map { position: relative; min-width: 0; min-height: 0; overflow: hidden; background: var(--tp-stage-bg); cursor: grab; touch-action: none; }
  .map:active { cursor: grabbing; }
  canvas { position: absolute; inset: 0; display: block; }
  canvas:focus-visible { outline: 2px solid var(--tp-focus); outline-offset: -2px; }
  .overlay { position: absolute; inset: 0; pointer-events: none; }
  .overlay .slot { pointer-events: auto; transition: opacity var(--tp-dur-fast); }
  .overlay .slot.dim { opacity: 0.25; }
  .overlay :global(.node) { transition: none; }
  .hatch-line { stroke: var(--tp-sealed-strong); stroke-width: 2; opacity: 0.5; }
  .info { position: absolute; left: var(--tp-space-5); bottom: var(--tp-space-4); color: var(--tp-text-muted); }
  .empty { display: grid; place-content: center; height: 100%; color: var(--tp-text-muted); }
</style>
