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
})
