// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { buildModel, type GraphModel } from '../lib/graph/model'
import type { GraphJsonDocument, SubgraphGraphJson } from '../lib/graph/schema'

export interface TinyCell {
  name: string | null
  calls?: string[]   // names of callees
  root?: boolean
  sealed?: string    // package name (seq 1); a sealed cell with '' has no origin
}

/** Hand-written models for edge cases. Hashes are the index in hex, zero-padded to 64 chars. */
export function tinyModel(cells: TinyCell[]): GraphModel {
  const hashOf = (i: number) => `${i.toString(16).padStart(4, '0')}${'0'.repeat(60)}`
  const byName = new Map(cells.map((c, i) => [c.name, hashOf(i)]))
  const subgraphs: SubgraphGraphJson[] = cells.map((c, i) => ({
    hash: hashOf(i),
    name: c.name,
    is_root: !!c.root,
    sealed: c.sealed !== undefined,
    ...(c.sealed
      ? { origin: { kind: 'package' as const, package: c.sealed, seq: 1, author_fingerprint: '00', bundle_id: 'b', license: 'MIT' } }
      : {}),
    declared_effects: 0,
    declared_effect_names: [],
    derived_effects: null,
    derived_effect_names: [],
    body_region: 0,
    sexpr: '()',
    call_targets: (c.calls ?? []).map((n) => {
      const h = byName.get(n)
      if (!h) throw new Error(`tinyModel: unknown callee ${n}`)
      return h
    }),
    regions: [{ id: 0, parent_node: null, role: 'body', args: [], results: [], nodes: [], edges: [] }],
  }))
  const doc: GraphJsonDocument = { schema_version: 1, source_kind: 'sexpr', entry: null, subgraphs }
  return buildModel(doc)
}
