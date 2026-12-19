// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { buildTerritories, callDepths, prefixOf } from './territories'
import { cellByName, fixtureModel } from '../../test/fixture'
import { tinyModel } from '../../test/tiny'

describe('buildTerritories on the bhttpd fixture', () => {
  const m = fixtureModel()
  const tm = buildTerritories(m)
  it('splits unprefixed cells by root reach and groups sealed cells by package', () => {
    expect(tm.territories.map((t) => [t.label, t.kind, t.cells.length])).toEqual([
      ['serve_http', 'root', 6],
      ['serve_https', 'root', 6],
      ['shared', 'shared', 22],
      ['binaric-http@2', 'package', 4],
      ['binaric-primitives-pure@1', 'package', 8],
    ])
  })
  it('puts every cell in exactly one territory', () => {
    const all = tm.territories.flatMap((t) => t.cells)
    expect(all).toHaveLength(46)
    expect(new Set(all).size).toBe(46)
    for (const t of tm.territories) for (const id of t.cells) expect(tm.territoryOf.get(id)).toBe(t.key)
  })
  it('starts each root territory with the root in row 0', () => {
    const t = tm.byKey.get(`root:${cellByName('serve_http').id}`)!
    expect(t.rows[0]).toEqual([cellByName('serve_http').id])
  })
  it('sorts rows by name', () => {
    for (const t of tm.territories)
      for (const row of t.rows) {
        const names = row.map((id) => m.byId.get(id)!.name)
        expect(names).toEqual([...names].sort())
      }
  })
  it('gives BFS depths: roots 0, every callee at most one deeper than its caller', () => {
    expect(tm.depth.get(cellByName('serve_http').id)).toBe(0)
    for (const c of m.cells) for (const t of c.callees) expect(tm.depth.get(t)!).toBeLessThanOrEqual(tm.depth.get(c.id)! + 1)
  })
  it('aggregates calls between territories into conduits', () => {
    let crossing = 0
    for (const c of m.cells) for (const t of c.callees) if (tm.territoryOf.get(c.id) !== tm.territoryOf.get(t)) crossing++
    expect(tm.conduits.reduce((s, c) => s + c.count, 0)).toBe(crossing)
    for (const c of tm.conduits) {
      expect(c.from).not.toBe(c.to)
      expect(c.sealed).toBe(tm.byKey.get(c.to)!.kind === 'package')
    }
  })
  it('builds the runtime dock from bedrock families', () => {
    expect(tm.dock).toHaveLength(10)
    const fs = tm.dock.find((d) => d.label === 'fs')!
    expect(fs.family).toBe('binaric.fs')
    expect(fs.count).toBeGreaterThan(0)
    expect(fs.cells.length).toBeGreaterThan(0)
  })
})

describe('territory rules on edge cases', () => {
  it('prefixOf uses the first segment and ignores a leading slash', () => {
    const m = tinyModel([{ name: 'a/b/c' }, { name: '/abs' }, { name: 'plain' }, { name: null }])
    expect(m.cells.map(prefixOf)).toEqual(['a', null, null, null])
  })
  it('without roots everything unprefixed is unreached', () => {
    const tm = buildTerritories(tinyModel([{ name: 'x', calls: ['y'] }, { name: 'y' }, { name: 'p/z' }]))
    expect(tm.territories.map((t) => [t.key, t.cells.length])).toEqual([['pfx:p', 1], ['unreached', 2]])
  })
  it('a prefixed root stays in its own territory; sealed beats everything', () => {
    const m = tinyModel([
      { name: 'tls/main', root: true, calls: ['tls/helper', 'lib/x'] },
      { name: 'tls/helper' },
      { name: 'lib/x', sealed: 'lib' },
    ])
    const tm = buildTerritories(m)
    expect(tm.territories.map((t) => t.key)).toEqual([`root:${m.byName.get('tls/main')!.id}`, 'pfx:tls', 'pkg:lib@1'])
    expect(tm.conduits.map((c) => [c.count, c.sealed])).toEqual([[1, false], [1, true]])
  })
  it('a sealed cell without origin goes to pkg:?', () => {
    const tm = buildTerritories(tinyModel([{ name: 'q', sealed: '' }]))
    expect(tm.territories.map((t) => [t.key, t.label])).toEqual([['pkg:?', 'sealed · unknown package']])
  })
  it('depth covers cycles that no root reaches', () => {
    const m = tinyModel([{ name: 'a', calls: ['b'] }, { name: 'b', calls: ['a'] }])
    const d = callDepths(m)
    expect([d.get(m.cells[0].id), d.get(m.cells[1].id)]).toEqual([0, 1])
  })
  it('compresses depths so a deep package starts at row 0', () => {
    const m = tinyModel([
      { name: 'r', root: true, calls: ['m'] },
      { name: 'm', calls: ['p/one'] },
      { name: 'p/one', sealed: 'pk', calls: ['p/two'] },
      { name: 'p/two', sealed: 'pk' },
    ])
    const t = buildTerritories(m).byKey.get('pkg:pk@1')!
    expect(t.rows.map((r) => r.map((id) => m.byId.get(id)!.name))).toEqual([['p/one'], ['p/two']])
  })
})
