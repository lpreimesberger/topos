import type { Cell, GraphModel } from '../graph/model'

export function cellHash(ref: string): string {
  return `#/cell/${encodeURIComponent(ref)}`
}

export function parseHash(hash: string): string | null {
  const m = /^#\/cell\/(.+)$/.exec(hash)
  if (!m) return null
  try {
    return decodeURIComponent(m[1])
  } catch {
    return null
  }
}

export function resolveCellRef(model: GraphModel, ref: string): Cell | null {
  return (
    model.byName.get(ref) ??
    model.byId.get(ref) ??
    (ref.length >= 6 ? model.cells.find((c) => c.hash?.startsWith(ref)) : undefined) ??
    null
  )
}
