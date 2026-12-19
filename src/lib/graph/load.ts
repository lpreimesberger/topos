// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { GraphJsonDocument } from './schema'

export const SUPPORTED_SCHEMA = 1

export class GraphLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GraphLoadError'
  }
}

export function parseGraph(text: string): GraphJsonDocument {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    throw new GraphLoadError(`Not valid JSON: ${(e as Error).message}`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new GraphLoadError('Graph JSON must be an object')
  }
  const doc = raw as Partial<GraphJsonDocument>
  if (doc.schema_version !== SUPPORTED_SCHEMA) {
    throw new GraphLoadError(
      `Unsupported schema_version ${String(doc.schema_version)} (Topos reads ${SUPPORTED_SCHEMA})`,
    )
  }
  if (!Array.isArray(doc.subgraphs)) throw new GraphLoadError('Graph JSON has no subgraphs[]')
  doc.subgraphs.forEach(checkSubgraph)
  return doc as GraphJsonDocument
}

const isStrOrNull = (v: unknown) => v === null || typeof v === 'string'

/** Shape-check the fields the UI dereferences, so bad input fails at load with a location, not mid-render. */
function checkSubgraph(raw: unknown, i: number): void {
  const fail = (what: string): never => {
    throw new GraphLoadError(`subgraphs[${i}]: ${what}`)
  }
  if (typeof raw !== 'object' || raw === null) fail('not an object')
  const sg = raw as Record<string, unknown>
  if (!isStrOrNull(sg.hash)) fail('hash must be a string or null')
  if (!isStrOrNull(sg.name)) fail('name must be a string or null')
  if (typeof sg.sexpr !== 'string') fail('sexpr must be a string')
  if (!Array.isArray(sg.call_targets)) fail('call_targets must be an array')
  if (!Array.isArray(sg.regions) || !sg.regions.every((r) => r && Array.isArray((r as { nodes?: unknown }).nodes)))
    fail('regions[].nodes must be arrays')
  if (!Array.isArray(sg.declared_effect_names)) fail('declared_effect_names must be an array')
  if (!Array.isArray(sg.derived_effect_names)) fail('derived_effect_names must be an array')
  if (sg.origin !== undefined) {
    const o = sg.origin as Record<string, unknown> | null
    if (
      !o || typeof o.package !== 'string' || typeof o.seq !== 'number' ||
      typeof o.author_fingerprint !== 'string' || typeof o.license !== 'string'
    ) fail('origin is malformed')
  }
}
