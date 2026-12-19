// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { provenanceFlag, type Cell, type GraphModel } from '../graph/model'

export type TerritoryKind = 'root' | 'shared' | 'prefix' | 'package' | 'unreached'

export interface Territory {
  key: string
  kind: TerritoryKind
  label: string
  cells: string[]   // cell ids in row-major order
  rows: string[][]  // cell ids by compressed depth; each row sorted by name, then id
}
export interface Conduit { key: string; from: string; to: string; count: number; sealed: boolean }
export interface DockFamily { family: string; label: string; count: number; cells: string[] }
export interface TerritoryMap {
  territories: Territory[]
  byKey: Map<string, Territory>
  territoryOf: Map<string, string> // cell id → territory key
  depth: Map<string, number>
  conduits: Conduit[]
  dock: DockFamily[]
}

const KIND_ORDER: Record<TerritoryKind, number> = { root: 0, shared: 1, prefix: 2, package: 3, unreached: 4 }
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** First name segment before '/', or null. Unnamed cells and a leading '/' have no prefix. */
export function prefixOf(c: Cell): string | null {
  if (c.raw.name === null) return null
  const i = c.name.indexOf('/')
  return i > 0 ? c.name.slice(0, i) : null
}

/** Shortest call distance from a root; then from caller-less cells; then from any leftover (cycles). */
export function callDepths(model: GraphModel): Map<string, number> {
  const depth = new Map<string, number>()
  const bfs = (seeds: Cell[]) => {
    const queue: Cell[] = []
    for (const s of seeds) {
      if (depth.has(s.id)) continue
      depth.set(s.id, 0)
      queue.push(s)
    }
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i]
      const d = depth.get(c.id)!
      for (const t of c.callees) {
        if (depth.has(t)) continue
        depth.set(t, d + 1)
        queue.push(model.byId.get(t)!)
      }
    }
  }
  bfs(model.roots)
  bfs(model.cells.filter((c) => !depth.has(c.id) && c.callers.length === 0))
  for (const c of model.cells) if (!depth.has(c.id)) bfs([c])
  return depth
}

/** For each reached cell: the first root that reaches it, and whether more than one does. */
function rootReach(model: GraphModel): Map<string, { root: string; many: boolean }> {
  const reach = new Map<string, { root: string; many: boolean }>()
  for (const r of model.roots) {
    const seen = new Set<string>([r.id])
    const stack: Cell[] = [r]
    while (stack.length) {
      const c = stack.pop()!
      for (const t of c.callees) {
        if (seen.has(t)) continue
        seen.add(t)
        stack.push(model.byId.get(t)!)
      }
    }
    for (const id of seen) {
      const prev = reach.get(id)
      if (!prev) reach.set(id, { root: r.id, many: false })
      else if (prev.root !== r.id) prev.many = true
    }
  }
  return reach
}

interface Slot { key: string; kind: TerritoryKind; label: string }

function slotFor(model: GraphModel, c: Cell, reach: Map<string, { root: string; many: boolean }>): Slot {
  if (c.tier === 'sealed') {
    const pk = c.packageKey
    const flag = provenanceFlag(c)
    return { key: `pkg:${pk ?? '?'}`, kind: 'package', label: pk ? (flag ? `${pk} · ${flag.toLowerCase()}` : pk) : 'sealed · unknown package' }
  }
  if (c.isRoot) return { key: `root:${c.id}`, kind: 'root', label: c.name }
  const p = prefixOf(c)
  if (p) return { key: `pfx:${p}`, kind: 'prefix', label: `${p}/` }
  const r = reach.get(c.id)
  if (!r) return { key: 'unreached', kind: 'unreached', label: 'unreached' }
  if (r.many) return { key: 'shared', kind: 'shared', label: 'shared' }
  return { key: `root:${r.root}`, kind: 'root', label: model.byId.get(r.root)!.name }
}

export function buildTerritories(model: GraphModel): TerritoryMap {
  const depth = callDepths(model)
  const reach = rootReach(model)

  const slots = new Map<string, Slot & { members: Cell[] }>()
  const territoryOf = new Map<string, string>()
  for (const c of model.cells) {
    const s = slotFor(model, c, reach)
    const entry = slots.get(s.key) ?? { ...s, members: [] }
    entry.members.push(c)
    slots.set(s.key, entry)
    territoryOf.set(c.id, s.key)
  }

  const territories: Territory[] = [...slots.values()]
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || cmp(a.label, b.label) || cmp(a.key, b.key))
    .map((s) => {
      const byDepth = new Map<number, Cell[]>()
      for (const c of s.members) {
        const d = depth.get(c.id)!
        const list = byDepth.get(d) ?? []
        list.push(c)
        byDepth.set(d, list)
      }
      const rows = [...byDepth.keys()]
        .sort((a, b) => a - b)
        .map((d) => byDepth.get(d)!.sort((a, b) => cmp(a.name, b.name) || cmp(a.id, b.id)).map((c) => c.id))
      return { key: s.key, kind: s.kind, label: s.label, rows, cells: rows.flat() }
    })
  const byKey = new Map(territories.map((t) => [t.key, t]))

  const counts = new Map<string, number>()
  for (const c of model.cells) {
    const a = territoryOf.get(c.id)!
    for (const t of c.callees) {
      const b = territoryOf.get(t)!
      if (a === b) continue
      const k = `${a}>${b}`
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
  }
  const conduits: Conduit[] = [...counts.entries()]
    .sort(([a], [b]) => cmp(a, b))
    .map(([key, count]) => {
      const i = key.indexOf('>')
      const to = key.slice(i + 1)
      return { key, from: key.slice(0, i), to, count, sealed: byKey.get(to)!.kind === 'package' }
    })

  const dock: DockFamily[] = [...model.bedrockFamilies.entries()].map(([family, refs]) => ({
    family,
    label: family.replace(/^binaric\./, ''),
    count: refs.reduce((s, r) => s + r.count, 0),
    cells: model.cells.filter((c) => c.bedrock.some((r) => r.family === family)).map((c) => c.id),
  }))

  return { territories, byKey, territoryOf, depth, conduits, dock }
}
