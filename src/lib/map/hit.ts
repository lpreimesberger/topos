// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { Detail } from './lod'
import { PITCH_X, PITCH_Y, type MapLayout } from './pack'

export type Hit = { kind: 'cell'; id: string } | { kind: 'territory'; key: string } | null

/** Cells win over their territory, except at the territories level where cells are not drawn. */
export function hitTest(layout: MapLayout, wx: number, wy: number, detail: Detail): Hit {
  if (detail !== 'territories') {
    const rx = PITCH_X * 0.4
    const ry = PITCH_Y * 0.45
    let best: string | null = null
    let bestD = Infinity
    for (const c of layout.cells) {
      const dx = Math.abs(c.x - wx)
      const dy = Math.abs(c.y - wy)
      if (dx > rx || dy > ry) continue
      if (dx + dy < bestD) {
        bestD = dx + dy
        best = c.id
      }
    }
    if (best) return { kind: 'cell', id: best }
  }
  for (const t of layout.territories) {
    if (wx >= t.x && wx <= t.x + t.w && wy >= t.y && wy <= t.y + t.h) return { kind: 'territory', key: t.key }
  }
  return null
}
