// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { MapLayout } from './pack'

/** screen = world × k + t */
export interface Camera { tx: number; ty: number; k: number }
export interface Rect { x: number; y: number; w: number; h: number }

export const K_MIN = 0.02
export const K_MAX = 2
const FOCUS_K_MIN = 0.62 // just above the cells threshold (80px / 132)
const FOCUS_K_MAX = 1.2

const clampK = (k: number) => Math.min(K_MAX, Math.max(K_MIN, k))

export function toScreen(c: Camera, wx: number, wy: number): [number, number] {
  return [wx * c.k + c.tx, wy * c.k + c.ty]
}
export function toWorld(c: Camera, sx: number, sy: number): [number, number] {
  return [(sx - c.tx) / c.k, (sy - c.ty) / c.k]
}
export function viewRect(c: Camera, vw: number, vh: number): Rect {
  return { x: -c.tx / c.k, y: -c.ty / c.k, w: vw / c.k, h: vh / c.k }
}
export function centerOn(wx: number, wy: number, k: number, vw: number, vh: number): Camera {
  return { k, tx: vw / 2 - wx * k, ty: vh / 2 - wy * k }
}
export function fitRect(r: Rect, vw: number, vh: number, margin = 40): Camera {
  const k = clampK(Math.min((vw - 2 * margin) / Math.max(r.w, 1), (vh - 2 * margin) / Math.max(r.h, 1)))
  return centerOn(r.x + r.w / 2, r.y + r.h / 2, k, vw, vh)
}
export function fitAll(layout: MapLayout, vw: number, vh: number): Camera {
  return fitRect({ x: 0, y: 0, w: layout.width, h: layout.height }, vw, vh)
}
export function zoomAt(c: Camera, sx: number, sy: number, factor: number): Camera {
  const k = clampK(c.k * factor)
  const [wx, wy] = toWorld(c, sx, sy)
  return { k, tx: sx - wx * k, ty: sy - wy * k }
}
export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { tx: c.tx + dx, ty: c.ty + dy, k: c.k }
}
export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  return { tx: a.tx + (b.tx - a.tx) * t, ty: a.ty + (b.ty - a.ty) * t, k: a.k + (b.k - a.k) * t }
}
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3
}

/** Fit the cell's territory, with k clamped to the cells level; center on the cell if the clamp zoomed in. */
export function focusCamera(layout: MapLayout, cellId: string, vw: number, vh: number): Camera | null {
  const cell = layout.cellById.get(cellId)
  if (!cell) return null
  const t = layout.territoryByKey.get(cell.territory)!
  const fit = fitRect(t, vw, vh)
  const k = Math.min(FOCUS_K_MAX, Math.max(FOCUS_K_MIN, fit.k))
  return k > fit.k ? centerOn(cell.x, cell.y, k, vw, vh) : centerOn(t.x + t.w / 2, t.y + t.h / 2, k, vw, vh)
}
