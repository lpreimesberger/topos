// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { GraphLoadError, parseGraph } from './load'
import { fixtureText } from '../../test/fixture'

describe('parseGraph', () => {
  it('parses the sample bundle graph', () => {
    const doc = parseGraph(fixtureText())
    expect(doc.schema_version).toBe(1)
    expect(doc.source_kind).toBe('bundle')
    expect(doc.subgraphs).toHaveLength(46)
  })
  it('rejects text that is not JSON', () => {
    expect(() => parseGraph('{nope')).toThrow(GraphLoadError)
    expect(() => parseGraph('{nope')).toThrow(/Not valid JSON/)
  })
  it('rejects an unsupported schema version', () => {
    expect(() => parseGraph('{"schema_version":2,"subgraphs":[]}')).toThrow(/Unsupported schema_version 2/)
  })
  it('rejects a document without subgraphs', () => {
    expect(() => parseGraph('{"schema_version":1}')).toThrow(/no subgraphs/)
  })
  it('rejects a non-object', () => {
    expect(() => parseGraph('42')).toThrow(/must be an object/)
  })
  it('rejects a malformed subgraph with a located message', () => {
    const doc = JSON.parse(fixtureText())
    delete doc.subgraphs[3].sexpr
    expect(() => parseGraph(JSON.stringify(doc))).toThrow(/subgraphs\[3\]: sexpr/)
  })
  it('rejects a malformed origin', () => {
    const doc = JSON.parse(fixtureText())
    const i = doc.subgraphs.findIndex((s: { origin?: unknown }) => s.origin)
    doc.subgraphs[i].origin = { package: 'x' }
    expect(() => parseGraph(JSON.stringify(doc))).toThrow(/origin is malformed/)
  })
})
