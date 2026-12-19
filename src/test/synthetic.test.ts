// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS module without types
import { synthetic } from '../../scripts/synthetic.mjs'
import { parseGraph } from '../lib/graph/load'
import { buildModel } from '../lib/graph/model'
import { tinyModel } from './tiny'

describe('synthetic graph', () => {
  it('is a valid, deterministic schema-v1 graph at scale', () => {
    const text = JSON.stringify(synthetic())
    expect(JSON.stringify(synthetic())).toBe(text)
    const m = buildModel(parseGraph(text))
    expect(m.cells).toHaveLength(3000)
    expect(m.roots).toHaveLength(12)
    const edges = m.cells.reduce((s, c) => s + c.callees.length, 0)
    expect(edges).toBeGreaterThan(8000)
    expect(edges).toBeLessThan(16000)
    expect(m.packages.size).toBe(4)
    expect(m.bedrockFamilies.size).toBeGreaterThan(8)
  })
})

describe('tinyModel', () => {
  it('builds calls, roots and sealed cells', () => {
    const m = tinyModel([{ name: 'a', root: true, calls: ['b'] }, { name: 'b', sealed: 'pkg' }])
    expect(m.roots.map((c) => c.name)).toEqual(['a'])
    expect(m.byName.get('a')!.callees).toEqual([m.byName.get('b')!.id])
    expect(m.byName.get('b')!.packageKey).toBe('pkg@1')
  })
})
