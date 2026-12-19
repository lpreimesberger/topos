// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { layoutHood, TAB } from './layout'
import { neighborhood } from '../graph/neighborhood'
import { cellByName, fixtureModel } from '../../test/fixture'

const W = 620, H = 620
const lay = (name: string) => layoutHood(neighborhood(fixtureModel(), cellByName(name).id), W, H)

describe('layoutHood', () => {
  it('centers the focus cell and docks bedrock on the right edge', () => {
    const l = lay('plain_stream_file')
    const focus = l.nodes.find((n) => n.kind === 'focus')!
    expect(focus.x).toBe(Math.round(W * 0.45))
    expect(focus.y).toBe((56 + (H - 72)) / 2)
    const br = l.nodes.filter((n) => n.kind === 'bedrock')
    expect(br).toHaveLength(2)
    for (const b of br) expect(b.x).toBe(W - 8 - TAB.w / 2)
    expect(l.edges).toHaveLength(4)
    for (const e of l.edges) expect(e.d.startsWith('M')).toBe(true)
  })
  it('keeps every node box inside the stage horizontally', () => {
    for (const name of ['plain_stream_file', 'plain_send_file', 'parse_request', 'serve_http']) {
      for (const n of lay(name).nodes) {
        expect(n.x - n.w / 2).toBeGreaterThanOrEqual(0)
        expect(n.x + n.w / 2).toBeLessThanOrEqual(W)
      }
    }
  })
  it('uses compact plates and an overflow marker when the right column is crowded', () => {
    const l = lay('parse_request')
    expect(l.nodes.filter((n) => n.kind === 'sealed').every((n) => n.compact)).toBe(true)
    expect(l.overflow).toContainEqual(expect.objectContaining({ column: 'right', count: 2 }))
  })
  it('labels nodes for humans', () => {
    const l = lay('plain_stream_file')
    expect(l.nodes.find((n) => n.label === 'plain_send_file')?.sub).toBe('hop 1 · caller')
    expect(l.nodes.find((n) => n.label === 'handle_plain')?.kind).toBe('distant')
    expect(l.nodes.find((n) => n.kind === 'bedrock')?.sub).toMatch(/^RUNTIME · /)
  })
  it('shrinks hop-1 cells to compact hexes in dense columns', () => {
    const dense = lay('plain_send_file').nodes.filter((n) => n.column === 'callees')
    expect(dense).toHaveLength(7)
    for (const n of dense) expect(n).toMatchObject({ compact: true, w: 40, h: 40 })
    const sparse = lay('plain_stream_file').nodes.find((n) => n.column === 'callers')!
    expect(sparse).toMatchObject({ compact: false, w: 56 })
  })
})
