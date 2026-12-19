// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { Cell, GraphModel } from '../graph/model'

export type StageMode = 'hood' | 'map'

/** A parsed `<name>@<hash-prefix>` cell reference. Either part may be absent. */
export interface CellRef {
  name: string | null
  hash: string | null
}

export interface Route {
  mode: StageMode
  ref: CellRef | null
}

const HASH_LEN = 12
const BASE: Record<StageMode, string> = { hood: '#/cell', map: '#/map' }

function refText(cell: Pick<Cell, 'name' | 'hash'>): string {
  const name = encodeURIComponent(cell.name)
  return cell.hash ? `${name}@${cell.hash.slice(0, HASH_LEN)}` : name
}

/** Name for readability, short hash for identity (names can repeat; hashes change on edit). */
export function routeHash(mode: StageMode, cell: Pick<Cell, 'name' | 'hash'> | null): string {
  return cell ? `${BASE[mode]}/${refText(cell)}` : BASE[mode]
}

export function cellHash(cell: Pick<Cell, 'name' | 'hash'>): string {
  return routeHash('hood', cell)
}

function parseRef(encoded: string): CellRef | null {
  let raw: string
  try {
    raw = decodeURIComponent(encoded)
  } catch {
    return null
  }
  const at = /^(.*)@([0-9a-f]{6,})$/i.exec(raw)
  if (at) return { name: at[1] || null, hash: at[2].toLowerCase() }
  // Bare ref: a name, or (legacy) a full/partial hash.
  return { name: raw, hash: null }
}

/** `#/cell/<ref>` → hood, `#/map[/<ref>]` → map. Anything else (or a malformed ref) → null. */
export function parseRoute(hash: string): Route | null {
  const m = /^#\/(cell|map)(?:\/(.+))?$/.exec(hash)
  if (!m) return null
  const mode: StageMode = m[1] === 'map' ? 'map' : 'hood'
  if (!m[2]) return mode === 'map' ? { mode, ref: null } : null
  const ref = parseRef(m[2])
  return ref ? { mode, ref } : null
}

export function parseHash(hash: string): CellRef | null {
  return parseRoute(hash)?.ref ?? null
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
