// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { GraphModel } from '../graph/model'
import { viewRect, type Camera, type Rect } from './camera'
import type { Detail } from './lod'
import { NOTCH, PITCH_X, type MapLayout, type PlacedTerritory } from './pack'

/** Colors come from the sealed --tp-* tokens at draw time; the fallbacks are Astrogation's values. */
export interface MapColors {
  bg: string; panel: string; wall: string; text: string; text2: string; muted: string; decor: string
  cell: string; distant: string; focus: string; call: string; sealed: string; sealedPlate: string
  font: string; sealDash: number[]
}

export const FALLBACK_COLORS: MapColors = {
  bg: '#05090E', panel: '#060B11', wall: '#1B3242', text: '#CFE3EE', text2: '#9FB7C6', muted: '#7891A3',
  decor: '#5B768A', cell: '#3BE0FF', distant: '#2A4A60', focus: '#3BE0FF', call: '#FFB547', sealed: '#FF8A95',
  sealedPlate: '#14181D', font: 'monospace', sealDash: [4, 4],
}

export function readColors(el: Element): MapColors {
  const s = getComputedStyle(el)
  const v = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback
  const f = FALLBACK_COLORS
  const dash = v('--tp-edge-seal-dash', '4 4').split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n))
  return {
    bg: v('--tp-bg', f.bg), panel: v('--tp-panel', f.panel), wall: v('--tp-divider', f.wall),
    text: v('--tp-text', f.text), text2: v('--tp-text-2', f.text2), muted: v('--tp-text-muted', f.muted),
    decor: v('--tp-decor', f.decor), cell: v('--tp-cell', f.cell), distant: v('--tp-cell-distant', f.distant),
    focus: v('--tp-focus', f.focus), call: v('--tp-call', f.call), sealed: v('--tp-sealed', f.sealed),
    sealedPlate: v('--tp-sealed-plate-0', f.sealedPlate), font: v('--tp-font-mono', f.font),
    sealDash: dash.length ? dash : f.sealDash,
  }
}

export interface DrawState {
  cam: Camera
  vw: number
  vh: number
  detail: Detail
  focusId: string | null
  hoverId: string | null
  hoverTerritory: string | null
  cursorTerritory: string | null
  highlight: Set<string> | null // emphasized cells; everything else is dimmed
  overlay: boolean              // the SVG overlay draws the cell glyphs
}

const HEX = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6)
const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const ellipsis = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s)

function wallPath(ctx: CanvasRenderingContext2D, t: PlacedTerritory) {
  ctx.beginPath()
  ctx.moveTo(t.x + NOTCH, t.y)
  ctx.lineTo(t.x + t.w, t.y)
  ctx.lineTo(t.x + t.w, t.y + t.h - NOTCH)
  ctx.lineTo(t.x + t.w - NOTCH, t.y + t.h)
  ctx.lineTo(t.x, t.y + t.h)
  ctx.lineTo(t.x, t.y + NOTCH)
  ctx.closePath()
}

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  HEX.forEach((a, i) => (i ? ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a))))
  ctx.closePath()
}

function lockGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, px: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x - 4 * px, y - 1 * px, 8 * px, 6 * px)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.3 * px
  ctx.beginPath()
  ctx.arc(x, y - 2.5 * px, 2.5 * px, Math.PI, 0)
  ctx.stroke()
}

/**
 * Paint the whole map for one frame. The caller sets the device-pixel-ratio transform first;
 * everything here is in CSS pixels (screen) or world units under the camera transform.
 */
export function drawMap(ctx: CanvasRenderingContext2D, layout: MapLayout, model: GraphModel, s: DrawState, col: MapColors): void {
  const { cam } = s
  const view = viewRect(cam, s.vw, s.vh)
  const px = 1 / cam.k // one screen pixel in world units
  const dim = (id: string) => (s.highlight && !s.highlight.has(id) ? 0.22 : 1)

  // Conduits touching these territories are drawn in full; in a busy map the rest fade back.
  const focusTerritory = s.focusId ? (layout.cellById.get(s.focusId)?.territory ?? null) : null
  const activeT = new Set([s.hoverTerritory, s.cursorTerritory, focusTerritory].filter((k): k is string => !!k))
  const busy = layout.conduits.length > 12
  const lit = (c: { from: string; to: string }) => !busy || activeT.has(c.from) || activeT.has(c.to)

  ctx.save()
  // Transparent: the stage's CSS background (a gradient token) shows through.
  ctx.clearRect(0, 0, s.vw, s.vh)
  ctx.translate(cam.tx, cam.ty)
  ctx.scale(cam.k, cam.k)

  // 1. Conduits (under the walls, so they show only in the gaps).
  for (const c of layout.conduits) {
    ctx.globalAlpha = s.highlight ? 0.3 : lit(c) ? 0.85 : 0.12
    ctx.strokeStyle = c.sealed ? col.sealed : col.call
    ctx.lineWidth = Math.min(8, 1 + Math.log2(c.count)) * px
    ctx.setLineDash(c.sealed ? col.sealDash.map((d) => d * px) : [])
    ctx.beginPath()
    c.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  // 2. Territory walls.
  for (const t of layout.territories) {
    if (!intersects(t, view)) continue
    const sealed = t.kind === 'package'
    const cursor = t.key === s.cursorTerritory
    const hot = cursor || t.key === s.hoverTerritory
    wallPath(ctx, t)
    ctx.fillStyle = sealed ? col.sealedPlate : col.panel
    ctx.fill()
    ctx.strokeStyle = cursor ? col.focus : hot ? col.text2 : sealed ? col.sealed : col.wall
    ctx.lineWidth = (hot ? 2 : 1) * px
    ctx.globalAlpha = sealed && !hot ? 0.55 : 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // 3. Calls inside territories, faint (density and cells levels only).
  if (s.detail !== 'territories') {
    ctx.strokeStyle = col.distant
    ctx.lineWidth = px
    ctx.globalAlpha = s.highlight ? 0.15 : 0.5
    ctx.beginPath()
    for (const a of layout.cells) {
      for (const t of model.byId.get(a.id)!.callees) {
        const b = layout.cellById.get(t)!
        if (b.territory !== a.territory) continue
        const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 }
        if (!intersects(box, view)) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
    }
    ctx.stroke()
    ctx.globalAlpha = 1

    // 4. The hovered cell's calls, in full color.
    const hover = s.hoverId ? model.byId.get(s.hoverId) : undefined
    const hp = hover ? layout.cellById.get(hover.id) : undefined
    if (hover && hp) {
      ctx.lineWidth = 1.5 * px
      for (const [ids, color] of [[hover.callees, col.call], [hover.callers, col.text2]] as const) {
        ctx.strokeStyle = color
        ctx.beginPath()
        for (const id of ids) {
          const q = layout.cellById.get(id)!
          ctx.moveTo(hp.x, hp.y)
          ctx.lineTo(q.x, q.y)
        }
        ctx.stroke()
      }
    }
  }

  // 5. Cells: dots at the density level, glyphs and names at the cells level (unless the SVG overlay draws them).
  const pitchPx = PITCH_X * cam.k
  if (s.detail === 'density') {
    const r = Math.min(6, Math.max(1.5, pitchPx * 0.12)) * px
    for (const c of layout.cells) {
      if (c.x < view.x - r || c.x > view.x + view.w + r || c.y < view.y - r || c.y > view.y + view.h + r) continue
      const cell = model.byId.get(c.id)!
      ctx.globalAlpha = dim(c.id)
      ctx.fillStyle = c.id === s.focusId ? col.focus : cell.tier === 'sealed' ? col.sealed : cell.isRoot ? col.cell : col.text2
      ctx.beginPath()
      ctx.arc(c.x, c.y, c.id === s.focusId ? r * 1.8 : r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  } else if (s.detail === 'cells' && !s.overlay) {
    const maxChars = Math.max(4, Math.floor(pitchPx / 7.5))
    ctx.font = `${11 * px}px ${col.font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (const c of layout.cells) {
      if (c.x < view.x - PITCH_X || c.x > view.x + view.w + PITCH_X || c.y < view.y - PITCH_X || c.y > view.y + view.h + PITCH_X) continue
      const cell = model.byId.get(c.id)!
      const focus = c.id === s.focusId
      ctx.globalAlpha = dim(c.id)
      ctx.lineWidth = (focus ? 2 : 1) * px
      if (cell.tier === 'sealed') {
        ctx.fillStyle = col.sealedPlate
        ctx.strokeStyle = focus ? col.focus : col.sealed
        ctx.fillRect(c.x - 26, c.y - 15, 52, 30)
        ctx.strokeRect(c.x - 26, c.y - 15, 52, 30)
        lockGlyph(ctx, c.x, c.y, 1, col.sealed)
      } else {
        hexPath(ctx, c.x, c.y, 18)
        ctx.fillStyle = col.panel
        ctx.fill()
        ctx.strokeStyle = focus ? col.focus : col.cell
        ctx.stroke()
        if (cell.isRoot) {
          ctx.setLineDash([3 * px, 4 * px])
          hexPath(ctx, c.x, c.y, 23)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
      ctx.fillStyle = cell.tier === 'sealed' ? col.sealed : focus ? col.text : col.text2
      ctx.fillText(ellipsis(cell.name, maxChars), c.x, c.y + 22)
    }
    ctx.globalAlpha = 1
  }

  // 6. Territory labels and counts (screen-sized text), then conduit counts on top.
  ctx.textBaseline = 'alphabetic'
  for (const t of layout.territories) {
    if (!intersects(t, view)) continue
    const wPx = t.w * cam.k
    if (wPx < 36) continue
    const sealed = t.kind === 'package'
    const size = wPx > 160 ? 12 : 10
    ctx.font = `${size * px}px ${col.font}`
    ctx.textAlign = 'left'
    const lx = t.x + (sealed ? 26 : 12) * px
    const ly = t.y + 20 * px
    if (sealed) lockGlyph(ctx, t.x + 14 * px, t.y + 15 * px, px, col.sealed)
    ctx.fillStyle = sealed ? col.sealed : t.kind === 'unreached' ? col.muted : col.text
    ctx.fillText(ellipsis(t.label, Math.max(3, Math.floor((wPx - 50) / (size * 0.62)))), lx, ly)
    ctx.font = `${10 * px}px ${col.font}`
    ctx.textAlign = 'right'
    ctx.fillStyle = col.muted
    ctx.fillText(String(t.count), t.x + t.w - 10 * px, t.y + t.h - 8 * px)
  }
  ctx.font = `${10 * px}px ${col.font}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const c of layout.conduits) {
    if (!lit(c)) continue
    const [x, y] = c.label
    if (x < view.x || x > view.x + view.w || y < view.y || y > view.y + view.h) continue
    const text = String(c.count)
    const w = ctx.measureText(text).width + 8 * px
    ctx.fillStyle = col.bg
    ctx.fillRect(x - w / 2, y - 7 * px, w, 14 * px)
    ctx.fillStyle = c.sealed ? col.sealed : col.call
    ctx.fillText(text, x, y)
  }

  ctx.restore()
}
