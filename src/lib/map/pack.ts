// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { Territory, TerritoryKind, TerritoryMap } from './territories'

/** World units. At zoom 1 one pitch fits a labeled hex. */
export const PITCH_X = 132
export const PITCH_Y = 96
export const HEAD = 40       // territory header (label, count)
export const PAD = 24        // inner padding
export const DEPTH_GAP = 16  // extra space between depth groups
export const GAP = 64        // space between territories
export const NOTCH = 12      // cut corner size

export interface PlacedCell { id: string; territory: string; x: number; y: number }
export interface PlacedTerritory {
  key: string
  kind: TerritoryKind
  label: string
  count: number
  x: number
  y: number
  w: number
  h: number
}
export interface PlacedConduit {
  key: string
  from: string
  to: string
  count: number
  sealed: boolean
  points: [number, number][]
  label: [number, number]
}
export interface MapLayout {
  width: number
  height: number
  cells: PlacedCell[]
  cellById: Map<string, PlacedCell>
  territories: PlacedTerritory[]
  territoryByKey: Map<string, PlacedTerritory>
  conduits: PlacedConduit[]
}

export function territoryColumns(n: number): number {
  return Math.min(200, Math.max(3, Math.ceil(Math.sqrt(2 * n))))
}

function measure(t: Territory) {
  const longest = t.rows.reduce((m, r) => Math.max(m, r.length), 0)
  const cols = Math.max(3, Math.min(territoryColumns(t.cells.length), longest))
  let lines = 0
  for (const row of t.rows) lines += Math.max(1, Math.ceil(row.length / cols))
  return {
    cols,
    w: PAD * 2 + cols * PITCH_X,
    h: HEAD + PAD + lines * PITCH_Y + Math.max(0, t.rows.length - 1) * DEPTH_GAP,
  }
}

const inside = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

/** The visible (outside every territory) point on the path nearest its middle, so counts never float inside a wall. */
function labelPoint(points: [number, number][], rects: PlacedTerritory[], fallback: [number, number]): [number, number] {
  const samples: [number, number][] = []
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i]
    const [x2, y2] = points[i + 1]
    for (let s = 0; s < 24; s++) samples.push([x1 + ((x2 - x1) * s) / 24, y1 + ((y2 - y1) * s) / 24])
  }
  samples.push(points[points.length - 1])
  const mid = (samples.length - 1) / 2
  let best: [number, number] | null = null
  let bestD = Infinity
  samples.forEach((p, i) => {
    if (rects.some((r) => inside(p[0], p[1], r))) return
    const d = Math.abs(i - mid)
    if (d < bestD) {
      bestD = d
      best = p
    }
  })
  return best ?? fallback
}

/** Shelf-pack territories in order; cells sit in centered lines, one depth group after another. */
export function packTerritories(tm: TerritoryMap): MapLayout {
  const ms = tm.territories.map((t) => ({ t, ...measure(t) }))
  const area = ms.reduce((s, m) => s + (m.w + GAP) * (m.h + GAP), 0)
  const widest = ms.reduce((s, m) => Math.max(s, m.w), 0)
  const shelfW = Math.max(widest, Math.sqrt(area * 1.6))

  const territories: PlacedTerritory[] = []
  const cells: PlacedCell[] = []
  let x = 0
  let y = 0
  let shelfH = 0
  let width = 0
  for (const m of ms) {
    if (x > 0 && x + m.w > shelfW) {
      x = 0
      y += shelfH + GAP
      shelfH = 0
    }
    territories.push({ key: m.t.key, kind: m.t.kind, label: m.t.label, count: m.t.cells.length, x, y, w: m.w, h: m.h })
    let line = 0
    m.t.rows.forEach((row, ri) => {
      row.forEach((id, i) => {
        const ln = Math.floor(i / m.cols)
        const inLine = Math.min(m.cols, row.length - ln * m.cols)
        const offset = ((m.cols - inLine) * PITCH_X) / 2
        cells.push({
          id,
          territory: m.t.key,
          x: x + PAD + offset + (i % m.cols) * PITCH_X + PITCH_X / 2,
          y: y + HEAD + ri * DEPTH_GAP + (line + ln) * PITCH_Y + PITCH_Y / 2,
        })
      })
      line += Math.max(1, Math.ceil(row.length / m.cols))
    })
    x += m.w + GAP
    shelfH = Math.max(shelfH, m.h)
    width = Math.max(width, x - GAP)
  }
  const height = ms.length ? y + shelfH : 0
  const territoryByKey = new Map(territories.map((t) => [t.key, t]))

  const conduits: PlacedConduit[] = tm.conduits.map((c) => {
    const a = territoryByKey.get(c.from)!
    const b = territoryByKey.get(c.to)!
    const ax = a.x + a.w / 2
    const ay = a.y + a.h / 2
    const bx = b.x + b.w / 2
    const by = b.y + b.h / 2
    const mx = (ax + bx) / 2
    const points: [number, number][] = ay === by ? [[ax, ay], [bx, by]] : [[ax, ay], [mx, ay], [mx, by], [bx, by]]
    return { ...c, points, label: labelPoint(points, territories, [mx, (ay + by) / 2]) }
  })

  return {
    width: ms.length ? width : 0,
    height,
    cells,
    cellById: new Map(cells.map((c) => [c.id, c])),
    territories,
    territoryByKey,
    conduits,
  }
}
