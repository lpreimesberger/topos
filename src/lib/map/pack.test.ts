// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS module without types
import { synthetic } from '../../../scripts/synthetic.mjs'
import { buildModel } from '../graph/model'
import { parseGraph } from '../graph/load'
import { buildTerritories } from './territories'
import { GAP, packTerritories, territoryColumns } from './pack'
import { fixtureModel } from '../../test/fixture'
import { tinyModel } from '../../test/tiny'

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('packTerritories', () => {
  const layout = packTerritories(buildTerritories(fixtureModel()))
  it('places every cell inside its territory', () => {
    expect(layout.cells).toHaveLength(46)
    for (const c of layout.cells) {
      const t = layout.territoryByKey.get(c.territory)!
      expect(c.x).toBeGreaterThan(t.x)
      expect(c.x).toBeLessThan(t.x + t.w)
      expect(c.y).toBeGreaterThan(t.y)
      expect(c.y).toBeLessThan(t.y + t.h)
    }
  })
  it('keeps territories apart by at least the gap', () => {
    const grown = layout.territories.map((t) => ({ x: t.x, y: t.y, w: t.w + GAP - 1, h: t.h + GAP - 1 }))
    for (let i = 0; i < grown.length; i++) for (let j = i + 1; j < grown.length; j++) expect(overlaps(grown[i], grown[j])).toBe(false)
  })
  it('never puts two cells on the same spot', () => {
    expect(new Set(layout.cells.map((c) => `${c.x},${c.y}`)).size).toBe(46)
  })
  it('is deterministic and fits in width × height', () => {
    const again = packTerritories(buildTerritories(fixtureModel()))
    expect(JSON.stringify(again.territories)).toBe(JSON.stringify(layout.territories))
    for (const t of layout.territories) {
      expect(t.x + t.w).toBeLessThanOrEqual(layout.width)
      expect(t.y + t.h).toBeLessThanOrEqual(layout.height)
    }
  })
  it('routes conduits between territory centers with a label point', () => {
    expect(layout.conduits.length).toBeGreaterThan(0)
    for (const c of layout.conduits) {
      const a = layout.territoryByKey.get(c.from)!
      const b = layout.territoryByKey.get(c.to)!
      expect(c.points[0]).toEqual([a.x + a.w / 2, a.y + a.h / 2])
      expect(c.points[c.points.length - 1]).toEqual([b.x + b.w / 2, b.y + b.h / 2])
      expect(c.label).toHaveLength(2)
    }
  })
  it('puts conduit counts in the gaps, not inside a territory', () => {
    for (const c of layout.conduits) {
      const [x, y] = c.label
      const covered = layout.territories.some((t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h)
      expect(covered).toBe(false)
    }
  })
  it('handles an empty bundle', () => {
    const empty = packTerritories(buildTerritories(tinyModel([])))
    expect([empty.width, empty.height, empty.cells.length]).toEqual([0, 0, 0])
  })
  it('column count grows with size and stays within bounds', () => {
    expect(territoryColumns(1)).toBe(3)
    expect(territoryColumns(50)).toBe(10)
    expect(territoryColumns(3000)).toBe(78)
    expect(territoryColumns(10 ** 6)).toBe(200)
  })
})

describe('scale', () => {
  it('lays out 3,000 cells quickly and landscape', () => {
    const m = buildModel(parseGraph(JSON.stringify(synthetic())))
    const t0 = performance.now()
    const layout = packTerritories(buildTerritories(m))
    const ms = performance.now() - t0
    expect(layout.cells).toHaveLength(3000)
    expect(layout.width).toBeGreaterThan(layout.height * 0.8)
    expect(ms).toBeLessThan(process.env.CI ? 1500 : 400) // CI runners are slow and shared
  })
})
