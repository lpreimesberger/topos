// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { BedrockRef, Cell, GraphModel } from '../graph/model'

export interface IndexRow { id: string; name: string; hint: string; tier: Cell['tier'] }
export interface IndexGroups {
  roots: IndexRow[]
  local: IndexRow[]
  sealed: { key: string; rows: IndexRow[] }[]
  bedrock: { family: string; refs: BedrockRef[] }[]
  counts: { roots: number; local: number; sealed: number; bedrock: number }
}

function hint(c: Cell): string {
  if (c.isRoot) return c.raw.declared_effect_names.join(' ')
  const parts: string[] = []
  if (c.callees.length) parts.push(`${c.callees.length}→`)
  if (c.hasLoop) parts.push('θ')
  return parts.join(' ')
}

const row = (c: Cell): IndexRow => ({ id: c.id, name: c.name, hint: hint(c), tier: c.tier })
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

export function groupIndex(model: GraphModel, query: string): IndexGroups {
  const q = query.trim().toLowerCase()
  const hit = (s: string) => q === '' || s.toLowerCase().includes(q)
  const cells = model.cells.filter((c) => hit(c.name))

  const roots = cells.filter((c) => c.isRoot).map(row)
  const local = cells.filter((c) => !c.isRoot && c.tier === 'local').sort(byName).map(row)
  const sealed = [...model.packages.entries()]
    .map(([key, list]) => ({ key, rows: list.filter((c) => hit(c.name)).sort(byName).map(row) }))
    .filter((p) => p.rows.length)
    .sort((a, b) => a.key.localeCompare(b.key))
  const bedrock = [...model.bedrockFamilies.entries()]
    .map(([family, refs]) => ({ family, refs: refs.filter((r) => hit(r.baseId)) }))
    .filter((f) => f.refs.length)

  const all = model.cells
  return {
    roots, local, sealed, bedrock,
    counts: {
      roots: all.filter((c) => c.isRoot).length,
      local: all.filter((c) => !c.isRoot && c.tier === 'local').length,
      sealed: all.filter((c) => c.tier === 'sealed').length,
      bedrock: [...model.bedrockFamilies.values()].reduce((n, r) => n + r.length, 0),
    },
  }
}
