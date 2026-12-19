// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { cellHash, parseHash, resolveCellRef } from './route'
import { parseRoute, routeHash } from './route'
import { buildModel } from '../graph/model'
import { cellByName, fixtureModel } from '../../test/fixture'

describe('route', () => {
  it('writes name plus a 12-char hash prefix', () => {
    expect(cellHash({ name: 'prims/cut', hash: 'abcdef0123456789ff' })).toBe('#/cell/prims%2Fcut@abcdef012345')
    expect(cellHash({ name: 'draft', hash: null })).toBe('#/cell/draft')
  })
  it('parses name@hash, bare names, and names containing @', () => {
    expect(parseHash('#/cell/prims%2Fcut@abcdef012345')).toEqual({ name: 'prims/cut', hash: 'abcdef012345' })
    expect(parseHash('#/cell/prims%2Fcut')).toEqual({ name: 'prims/cut', hash: null })
    expect(parseHash('#/cell/a@b')).toEqual({ name: 'a@b', hash: null })
  })
  it('ignores unrelated hashes', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/other')).toBeNull()
  })
  it('returns null for a malformed percent-encoding', () => {
    expect(parseHash('#/cell/%E0%A4%A')).toBeNull()
  })
  it('round-trips every cell in the fixture', () => {
    const m = fixtureModel()
    for (const c of m.cells) expect(resolveCellRef(m, parseHash(cellHash(c))!)).toBe(c)
  })
  it('resolves bare names and legacy hash refs', () => {
    const m = fixtureModel()
    const c = cellByName('plain_stream_file')
    expect(resolveCellRef(m, { name: 'plain_stream_file', hash: null })).toBe(c)
    expect(resolveCellRef(m, { name: c.hash!, hash: null })).toBe(c)
    expect(resolveCellRef(m, { name: c.hash!.slice(0, 10), hash: null })).toBe(c)
    expect(resolveCellRef(m, { name: 'abc', hash: null })).toBeNull()
  })
  it('falls back to the name when the hash is stale', () => {
    const m = fixtureModel()
    const c = cellByName('plain_stream_file')
    expect(resolveCellRef(m, { name: 'plain_stream_file', hash: '000000000000' })).toBe(c)
  })
  it('tells apart cells that share a name', () => {
    const m = fixtureModel()
    const a = cellByName('plain_stream_file')
    const b = cellByName('plain_send_file')
    const dup = buildModel({
      ...m.doc,
      subgraphs: m.doc.subgraphs.map((sg) => (sg.hash === b.hash ? { ...sg, name: a.name } : sg)),
    })
    expect(resolveCellRef(dup, parseHash(cellHash(b))!)?.hash).toBe(b.hash)
    expect(resolveCellRef(dup, parseHash(cellHash(a))!)?.hash).toBe(a.hash)
  })
})

describe('routes with a stage mode', () => {
  const cell = { name: 'prims/cut', hash: 'abcdef0123456789ff' }
  it('writes hood and map routes', () => {
    expect(routeHash('hood', cell)).toBe('#/cell/prims%2Fcut@abcdef012345')
    expect(routeHash('map', cell)).toBe('#/map/prims%2Fcut@abcdef012345')
    expect(routeHash('map', null)).toBe('#/map')
  })
  it('parses the mode and the ref', () => {
    expect(parseRoute('#/map/prims%2Fcut@abcdef012345')).toEqual({ mode: 'map', ref: { name: 'prims/cut', hash: 'abcdef012345' } })
    expect(parseRoute('#/cell/x')).toEqual({ mode: 'hood', ref: { name: 'x', hash: null } })
    expect(parseRoute('#/map')).toEqual({ mode: 'map', ref: null })
    expect(parseRoute('#/cell')).toBeNull()
    expect(parseRoute('#/elsewhere')).toBeNull()
    expect(parseRoute('#/map/%E0%A4%A')).toBeNull()
  })
})
