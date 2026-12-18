import { describe, expect, it } from 'vitest'
import { cellHash, parseHash, resolveCellRef } from './route'
import { cellByName, fixtureModel } from '../../test/fixture'

describe('route', () => {
  it('round-trips names with slashes', () => {
    expect(cellHash('prims/cut')).toBe('#/cell/prims%2Fcut')
    expect(parseHash('#/cell/prims%2Fcut')).toBe('prims/cut')
  })
  it('ignores unrelated hashes', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/other')).toBeNull()
  })
  it('returns null for a malformed percent-encoding', () => {
    expect(parseHash('#/cell/%E0%A4%A')).toBeNull()
  })
  it('resolves by name, full hash, or hash prefix', () => {
    const m = fixtureModel()
    const c = cellByName('plain_stream_file')
    expect(resolveCellRef(m, 'plain_stream_file')).toBe(c)
    expect(resolveCellRef(m, c.hash!)).toBe(c)
    expect(resolveCellRef(m, c.hash!.slice(0, 10))).toBe(c)
    expect(resolveCellRef(m, 'abc')).toBeNull()
  })
})
