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
  return doc as GraphJsonDocument
}
