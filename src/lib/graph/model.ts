// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { GraphJsonDocument, NodeGraphJson, SubgraphGraphJson, Verification } from './schema'

export type Tier = 'local' | 'sealed'

export interface BedrockRef {
  baseId: string      // contract id without the '#<hash>' suffix
  contractId: string  // full id as emitted
  family: string      // e.g. 'binaric.fs'
  op: string          // baseId without 'binaric.' (display label)
  effect: string
  capLaw: string
  count: number       // ops using it (per cell, or bundle-wide in bedrockFamilies)
}

export interface Cell {
  id: string            // hash, or 'idx:<n>' for uncommitted cells
  hash: string | null
  name: string
  shortHash: string
  isRoot: boolean
  tier: Tier
  group: string | null  // prefix before the last '/', e.g. 'prims'
  hasLoop: boolean
  callees: string[]     // cell ids, deduped, call_targets order, no self
  callers: string[]     // cell ids
  bedrock: BedrockRef[] // sorted by baseId
  packageKey: string | null // 'package@seq' for sealed cells
  /** The compiler's provenance verdict for a package cell; null for local cells and older exports. */
  provenance: Verification | null
  raw: SubgraphGraphJson
}

export interface GraphModel {
  doc: GraphJsonDocument
  cells: Cell[]
  byId: Map<string, Cell>
  byName: Map<string, Cell>
  roots: Cell[]
  entry: Cell | null
  packages: Map<string, Cell[]>
  bedrockFamilies: Map<string, BedrockRef[]>
}

/** 'UNVERIFIED' / 'INVALID' when the compiler could not verify a package cell, else null. */
export function provenanceFlag(c: Pick<Cell, 'provenance'>): 'UNVERIFIED' | 'INVALID' | null {
  return c.provenance === 'unverified' ? 'UNVERIFIED' : c.provenance === 'invalid' ? 'INVALID' : null
}

/** The worst verdict across a package's cells. */
export function packageFlag(cells: Pick<Cell, 'provenance'>[]): 'UNVERIFIED' | 'INVALID' | null {
  if (cells.some((c) => c.provenance === 'invalid')) return 'INVALID'
  return cells.some((c) => c.provenance === 'unverified') ? 'UNVERIFIED' : null
}

/** Second line under a sealed cell's name: 'package@seq', plus the verdict when it is not verified. */
export function packageSub(c: Pick<Cell, 'packageKey' | 'provenance'>): string {
  const flag = provenanceFlag(c)
  return `${c.packageKey ?? 'sealed'}${flag ? ` · ${flag.toLowerCase()}` : ''}`
}

export function allNodes(sg: SubgraphGraphJson): NodeGraphJson[] {
  return sg.regions.flatMap((r) => r.nodes)
}

export function bedrockBaseId(contractId: string): string {
  const i = contractId.indexOf('#')
  return i === -1 ? contractId : contractId.slice(0, i)
}

export function bedrockFamily(baseId: string): string {
  return baseId.split('.').slice(0, 2).join('.')
}

function bedrockRefs(sg: SubgraphGraphJson): BedrockRef[] {
  const refs = new Map<string, BedrockRef>()
  for (const n of allNodes(sg)) {
    if (n.kind !== 'bedrock' || !n.contract_id) continue
    const baseId = bedrockBaseId(n.contract_id)
    const prev = refs.get(baseId)
    if (prev) {
      prev.count++
      continue
    }
    refs.set(baseId, {
      baseId,
      contractId: n.contract_id,
      family: bedrockFamily(baseId),
      op: baseId.replace(/^binaric\./, ''),
      effect: n.effect ?? 'pure',
      capLaw: n.cap_law ?? '',
      count: 1,
    })
  }
  return [...refs.values()].sort((a, b) => a.baseId.localeCompare(b.baseId))
}

export function buildModel(doc: GraphJsonDocument): GraphModel {
  const cells: Cell[] = doc.subgraphs.map((sg, i) => {
    const id = sg.hash ?? `idx:${i}`
    const name = sg.name ?? `#${(sg.hash ?? id).slice(0, 12)}`
    const slash = name.lastIndexOf('/')
    return {
      id,
      hash: sg.hash,
      name,
      shortHash: (sg.hash ?? '').slice(0, 12),
      isRoot: sg.is_root,
      // A package cell is library code whether or not its provenance verified;
      // the verdict is shown separately (cell.provenance).
      tier: sg.sealed || sg.origin ? 'sealed' : 'local',
      group: slash > 0 ? name.slice(0, slash) : null,
      hasLoop: sg.regions.some((r) => r.role === 'theta_body'),
      callees: [],
      callers: [],
      bedrock: bedrockRefs(sg),
      packageKey: sg.origin ? `${sg.origin.package}@${sg.origin.seq}` : null,
      provenance: sg.origin?.verification ?? null,
      raw: sg,
    }
  })

  const byId = new Map(cells.map((c) => [c.id, c]))
  const byName = new Map(cells.map((c) => [c.name, c]))

  for (const c of cells) {
    const seen = new Set<string>()
    for (const t of c.raw.call_targets) {
      if (t === c.id || seen.has(t) || !byId.has(t)) continue
      seen.add(t)
      c.callees.push(t)
      byId.get(t)!.callers.push(c.id)
    }
  }

  const packages = new Map<string, Cell[]>()
  for (const c of cells) {
    if (!c.packageKey) continue
    const list = packages.get(c.packageKey) ?? []
    list.push(c)
    packages.set(c.packageKey, list)
  }

  const famIndex = new Map<string, Map<string, BedrockRef>>()
  for (const c of cells) {
    for (const r of c.bedrock) {
      const fam = famIndex.get(r.family) ?? new Map<string, BedrockRef>()
      const prev = fam.get(r.baseId)
      if (prev) prev.count += r.count
      else fam.set(r.baseId, { ...r })
      famIndex.set(r.family, fam)
    }
  }
  const bedrockFamilies = new Map<string, BedrockRef[]>(
    [...famIndex.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fam, refs]) => [fam, [...refs.values()].sort((a, b) => a.baseId.localeCompare(b.baseId))]),
  )

  const roots = cells.filter((c) => c.isRoot)
  const entry = (doc.entry ? byId.get(doc.entry) : undefined) ?? roots[0] ?? null

  return { doc, cells, byId, byName, roots, entry, packages, bedrockFamilies }
}
