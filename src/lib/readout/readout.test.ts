// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { buildReadout, ByteIndex } from './readout'
import { cellByName, fixtureModel } from '../../test/fixture'

describe('ByteIndex', () => {
  it('converts UTF-8 byte offsets to string indices', () => {
    const b = new ByteIndex('aθb')
    expect(b.toChar(3)).toBe(2)
    expect(b.slice(1, 3)).toBe('θ')
  })
})

describe('buildReadout', () => {
  it('plain_stream_file: theta band, bedrock notes, loop note', () => {
    const r = buildReadout(cellByName('plain_stream_file'), fixtureModel())
    expect(r.bands).toEqual([{ regionId: 1, role: 'theta_body', glyph: 'θ', fromLine: 4, toLine: 13, depth: 0 }])
    expect(r.notes).toEqual([
      { line: 6, kind: 'bedrock', text: 'RUNTIME binaric.fs.read/1 · preserve' },
      { line: 10, kind: 'bedrock', text: 'RUNTIME binaric.conn.write/1 · preserve' },
      { line: 13, kind: 'loop', text: '⟲ while %cont' },
    ])
    expect(r.links).toEqual([])
  })
  it('plain_send_file: call links point at the callee name, sealed calls get a note', () => {
    const cell = cellByName('plain_send_file')
    const r = buildReadout(cell, fixtureModel())
    const target = cellByName('plain_stream_file').id
    const link = r.links.find((l) => l.targetId === target)!
    expect(cell.raw.sexpr.slice(link.from, link.to)).toBe('@plain_stream_file')
    expect(link.sealed).toBe(false)
    expect(r.notes).toContainEqual({ line: 41, kind: 'sealed-call', text: 'SEALED binaric-primitives-pure@1' })
    expect(r.links.find((l) => l.targetId === cellByName('prims/contains').id)?.sealed).toBe(true)
  })
  it('nests band depth for regions inside regions', () => {
    const r = buildReadout(cellByName('plain_send_file'), fixtureModel())
    expect(r.bands.length).toBeGreaterThan(0)
    expect(Math.max(...r.bands.map((b) => b.depth))).toBeGreaterThan(0)
    expect(r.bands.every((b) => b.fromLine <= b.toLine)).toBe(true)
  })
})
