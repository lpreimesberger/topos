// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { Rect } from './camera'
import { PITCH_X, type MapLayout, type PlacedCell } from './pack'

export type Detail = 'territories' | 'density' | 'cells'

export const DENSITY_PX = 14  // on-screen cell pitch where dots appear
export const CELLS_PX = 80    // on-screen cell pitch where labeled cells appear
export const OVERLAY_MAX = 100 // MASTER.md §5: SVG below ~100 visible cells, canvas above

export function detailFor(k: number): Detail {
  const pitch = PITCH_X * k
  return pitch < DENSITY_PX ? 'territories' : pitch < CELLS_PX ? 'density' : 'cells'
}

export function visibleCells(layout: MapLayout, view: Rect, margin = PITCH_X / 2): PlacedCell[] {
  const x0 = view.x - margin
  const y0 = view.y - margin
  const x1 = view.x + view.w + margin
  const y1 = view.y + view.h + margin
  return layout.cells.filter((c) => c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1)
}
