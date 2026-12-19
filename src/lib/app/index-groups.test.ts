// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { groupIndex } from './index-groups'
import { fixtureModel } from '../../test/fixture'

describe('groupIndex', () => {
  it('builds roots, local cells, sealed packages and bedrock families', () => {
    const g = groupIndex(fixtureModel(), '')
    expect(g.roots.map((r) => r.name)).toEqual(['serve_http', 'serve_https'])
    expect(g.sealed.map((p) => p.key)).toEqual(['binaric-http@2', 'binaric-primitives-pure@1'])
    expect(g.bedrock).toHaveLength(10)
    expect(g.counts).toEqual({ roots: 2, local: 32, sealed: 12, bedrock: 28 })
  })
  it('filters by substring, case-insensitive', () => {
    const g = groupIndex(fixtureModel(), 'STREAM')
    const names = [...g.roots, ...g.local].map((r) => r.name).sort()
    expect(names).toEqual(['plain_stream_file', 'tls_stream_file'])
    expect(g.sealed).toEqual([])
  })
  it('hints show out-degree and loops', () => {
    const g = groupIndex(fixtureModel(), 'plain_stream_file')
    expect(g.local[0].hint).toBe('θ')
    const h = groupIndex(fixtureModel(), 'plain_send_file').local[0].hint
    expect(h).toBe('8→')
  })
})
