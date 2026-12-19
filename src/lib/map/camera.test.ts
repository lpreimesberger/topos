// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { centerOn, fitAll, fitRect, focusCamera, K_MAX, K_MIN, lerpCamera, panBy, toScreen, toWorld, viewRect, zoomAt } from './camera'
import { detailFor, visibleCells } from './lod'
import { hitTest } from './hit'
import { buildTerritories } from './territories'
import { packTerritories, PITCH_X } from './pack'
import { cellByName, fixtureModel } from '../../test/fixture'

const layout = packTerritories(buildTerritories(fixtureModel()))

describe('camera', () => {
  it('maps world to screen and back', () => {
    const c = { tx: 10, ty: -20, k: 0.5 }
    expect(toScreen(c, 100, 200)).toEqual([60, 80])
    expect(toWorld(c, 60, 80)).toEqual([100, 200])
  })
  it('zoomAt keeps the point under the cursor fixed and clamps k', () => {
    const c = { tx: 0, ty: 0, k: 1 }
    const z = zoomAt(c, 300, 200, 2)
    expect(toWorld(z, 300, 200)).toEqual(toWorld(c, 300, 200))
    expect(zoomAt(c, 0, 0, 1000).k).toBe(K_MAX)
    expect(zoomAt(c, 0, 0, 0.00001).k).toBe(K_MIN)
  })
  it('fitRect centers the rect inside the margin', () => {
    const c = fitRect({ x: 0, y: 0, w: 1000, h: 500 }, 600, 400, 50)
    expect(c.k).toBe(0.5)
    expect(toScreen(c, 500, 250)).toEqual([300, 200])
  })
  it('viewRect, panBy and lerp are consistent', () => {
    const c = centerOn(0, 0, 2, 400, 200)
    expect(viewRect(c, 400, 200)).toEqual({ x: -100, y: -50, w: 200, h: 100 })
    expect(panBy(c, 5, -5)).toEqual({ tx: c.tx + 5, ty: c.ty - 5, k: 2 })
    const a = { tx: 0, ty: 0, k: 1 }
    const b = { tx: 100, ty: 50, k: 2 }
    expect(lerpCamera(a, b, 0)).toEqual(a)
    expect(lerpCamera(a, b, 1)).toEqual(b)
  })
  it('focusCamera shows the cell at the cells level, within its territory', () => {
    const id = cellByName('plain_stream_file').id
    const c = focusCamera(layout, id, 1000, 700)!
    expect(c.k).toBeGreaterThanOrEqual(0.6)
    expect(c.k).toBeLessThanOrEqual(1.2)
    const p = layout.cellById.get(id)!
    const [sx, sy] = toScreen(c, p.x, p.y)
    expect(sx).toBeGreaterThanOrEqual(0)
    expect(sx).toBeLessThanOrEqual(1000)
    expect(sy).toBeGreaterThanOrEqual(0)
    expect(sy).toBeLessThanOrEqual(700)
    expect(focusCamera(layout, 'nope', 1000, 700)).toBeNull()
  })
  it('fitAll shows the whole bundle', () => {
    const c = fitAll(layout, 1000, 700)
    const v = viewRect(c, 1000, 700)
    expect(v.x).toBeLessThanOrEqual(0)
    expect(v.y).toBeLessThanOrEqual(0)
    expect(v.x + v.w).toBeGreaterThanOrEqual(layout.width)
    expect(v.y + v.h).toBeGreaterThanOrEqual(layout.height)
  })
})

describe('level of detail', () => {
  it('switches on the on-screen cell pitch', () => {
    expect(detailFor(13.9 / PITCH_X)).toBe('territories')
    expect(detailFor(14.1 / PITCH_X)).toBe('density')
    expect(detailFor(79.9 / PITCH_X)).toBe('density')
    expect(detailFor(80.1 / PITCH_X)).toBe('cells')
  })
  it('culls cells to the view rect plus a margin', () => {
    expect(visibleCells(layout, { x: -1e6, y: -1e6, w: 2e6, h: 2e6 })).toHaveLength(46)
    expect(visibleCells(layout, { x: -1e6, y: -1e6, w: 10, h: 10 })).toHaveLength(0)
  })
})

describe('hitTest', () => {
  it('finds cells (except at territory level), then territories, then nothing', () => {
    const p = layout.cellById.get(cellByName('pad2').id)!
    expect(hitTest(layout, p.x + 5, p.y - 5, 'cells')).toEqual({ kind: 'cell', id: p.id })
    expect(hitTest(layout, p.x, p.y, 'territories')).toEqual({ kind: 'territory', key: p.territory })
    const t = layout.territories[0]
    expect(hitTest(layout, t.x + 3, t.y + 3, 'cells')).toEqual({ kind: 'territory', key: t.key })
    expect(hitTest(layout, -500, -500, 'cells')).toBeNull()
  })
})
