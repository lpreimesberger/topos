import type { Cell, GraphModel } from '../graph/model'

/** A parsed `#/cell/<name>@<hash-prefix>` route. Either part may be absent. */
export interface CellRef {
  name: string | null
  hash: string | null
}

const HASH_LEN = 12

/** Name for readability, short hash for identity (names can repeat; hashes change on edit). */
export function cellHash(cell: Pick<Cell, 'name' | 'hash'>): string {
  const name = encodeURIComponent(cell.name)
  return cell.hash ? `#/cell/${name}@${cell.hash.slice(0, HASH_LEN)}` : `#/cell/${name}`
}

export function parseHash(hash: string): CellRef | null {
  const m = /^#\/cell\/(.+)$/.exec(hash)
  if (!m) return null
  let raw: string
  try {
    raw = decodeURIComponent(m[1])
  } catch {
    return null
  }
  const at = /^(.*)@([0-9a-f]{6,})$/i.exec(raw)
  if (at) return { name: at[1] || null, hash: at[2].toLowerCase() }
  // Bare ref: a name, or (legacy) a full/partial hash.
  return { name: raw, hash: null }
}

function byHashPrefix(model: GraphModel, prefix: string, name: string | null): Cell | undefined {
  if (prefix.length < 6) return undefined
  const hits = model.cells.filter((c) => c.hash?.startsWith(prefix))
  return hits.find((c) => c.name === name) ?? (hits.length === 1 ? hits[0] : undefined)
}

/** Hash wins; a stale hash falls back to the name, so links survive edits in phase 2. */
export function resolveCellRef(model: GraphModel, ref: CellRef): Cell | null {
  if (ref.hash) {
    const hit = byHashPrefix(model, ref.hash, ref.name)
    if (hit) return hit
  }
  if (!ref.name) return null
  return (
    model.byName.get(ref.name) ??
    model.byId.get(ref.name) ??
    (/^[0-9a-f]+$/i.test(ref.name) ? byHashPrefix(model, ref.name.toLowerCase(), null) : undefined) ??
    null
  )
}
