// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { bedrockBaseId, bedrockFamily } from './model'
import { cellByName, fixtureModel } from '../../test/fixture'

const names = (ids: string[]) => ids.map((id) => fixtureModel().byId.get(id)!.name).sort()

describe('buildModel', () => {
  it('indexes every cell', () => {
    const m = fixtureModel()
    expect(m.cells).toHaveLength(46)
    expect(m.cells.filter((c) => c.tier === 'sealed')).toHaveLength(12)
    expect(m.roots.map((c) => c.name)).toEqual(['serve_http', 'serve_https'])
    expect(m.entry?.name).toBe('serve_http')
  })
  it('derives callers, callees, bedrock and loop flags', () => {
    const c = cellByName('plain_stream_file')
    expect(c.tier).toBe('local')
    expect(c.hasLoop).toBe(true)
    expect(names(c.callers)).toEqual(['plain_send_file'])
    expect(c.callees).toEqual([])
    expect(c.bedrock.map((b) => b.baseId)).toEqual(['binaric.conn.write/1', 'binaric.fs.read/1'])
    expect(c.bedrock[1]).toMatchObject({ family: 'binaric.fs', op: 'fs.read/1', capLaw: 'preserve', count: 1 })
    expect(names(cellByName('parse_request').callers)).toEqual(['handle_plain', 'handle_tls'])
  })
  it('marks sealed cells with group and package', () => {
    const cut = cellByName('prims/cut')
    expect(cut.tier).toBe('sealed')
    expect(cut.group).toBe('prims')
    expect(cut.packageKey).toBe('binaric-primitives-pure@1')
    const m = fixtureModel()
    expect([...m.packages.keys()].sort()).toEqual(['binaric-http@2', 'binaric-primitives-pure@1'])
  })
  it('groups bedrock contracts by family', () => {
    const m = fixtureModel()
    expect(m.bedrockFamilies.size).toBe(10)
    const total = [...m.bedrockFamilies.values()].reduce((n, refs) => n + refs.length, 0)
    expect(total).toBe(28)
  })
  it('normalizes bedrock ids', () => {
    expect(bedrockBaseId('binaric.chan.send_t/1#abcd')).toBe('binaric.chan.send_t/1')
    expect(bedrockBaseId('binaric.fs.read/1')).toBe('binaric.fs.read/1')
    expect(bedrockFamily('binaric.hw.gpio_watch_t')).toBe('binaric.hw')
  })
})
