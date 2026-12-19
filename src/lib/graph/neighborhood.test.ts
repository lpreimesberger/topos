// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { neighborhood, rootPath, RIGHT_MAX } from './neighborhood'
import { cellByName, fixtureModel } from '../../test/fixture'

const n = (cells: { name: string }[]) => cells.map((c) => c.name).sort()

describe('neighborhood', () => {
  it('plain_stream_file: one caller chain, two bedrock contracts', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_stream_file').id)
    expect(h.focus.name).toBe('plain_stream_file')
    expect(n(h.callers.items)).toEqual(['plain_send_file'])
    expect(n(h.callers2.items)).toEqual(['handle_plain'])
    expect(h.callees.items).toEqual([])
    expect(h.sealed.items).toEqual([])
    expect(h.bedrock.items.map((b) => b.baseId)).toEqual(['binaric.conn.write/1', 'binaric.fs.read/1'])
    const kinds = h.edges.map((e) => e.kind).sort()
    expect(kinds).toEqual(['bedrock', 'bedrock', 'call', 'distant'])
  })
  it('plain_send_file: splits local and sealed callees', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_send_file').id)
    expect(n(h.sealed.items)).toEqual(['prims/contains'])
    expect(h.callees.items).toHaveLength(7)
    expect(h.callees.hidden).toBe(0)
    expect(n(h.callers2.items)).toEqual(['worker_plain'])
  })
  it('parse_request: caps the sealed column with an overflow count', () => {
    const h = neighborhood(fixtureModel(), cellByName('parse_request').id)
    expect(h.callees.items).toEqual([])
    expect(h.sealed.items).toHaveLength(RIGHT_MAX - 1)
    expect(h.sealed.hidden).toBe(7 - (RIGHT_MAX - 1))
    expect(n(h.callers2.items)).toEqual(['worker_plain', 'worker_tls'])
  })
  it('hops=1 omits second-hop callers', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_stream_file').id, 1)
    expect(h.callers2.items).toEqual([])
    expect(h.edges.some((e) => e.kind === 'distant')).toBe(false)
  })
  it('throws on unknown ids', () => {
    expect(() => neighborhood(fixtureModel(), 'nope')).toThrow(/Unknown cell/)
  })
})

describe('rootPath', () => {
  it('finds the shortest call path from a root', () => {
    const p = rootPath(fixtureModel(), cellByName('plain_stream_file').id).map((c) => c.name)
    expect(p).toEqual(['serve_http', 'serve_loop', 'worker_plain', 'handle_plain', 'plain_send_file', 'plain_stream_file'])
  })
  it('is just the cell for a root', () => {
    expect(rootPath(fixtureModel(), cellByName('serve_http').id).map((c) => c.name)).toEqual(['serve_http'])
  })
})
