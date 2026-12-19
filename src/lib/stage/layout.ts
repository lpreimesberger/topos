// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { packageSub, provenanceFlag, type Cell } from '../graph/model'
import { bedrockKey, type EdgeKind, type Hood } from '../graph/neighborhood'
import { elbow } from './geometry'

export type LaidKind = 'focus' | 'cell' | 'distant' | 'sealed' | 'bedrock'
export type ColumnName = 'callers2' | 'callers' | 'focus' | 'callees' | 'right'

export interface LaidNode {
  key: string
  kind: LaidKind
  column: ColumnName
  x: number   // center
  y: number   // center
  w: number
  h: number
  label: string
  sub: string
  title: string          // full text for tooltip / aria
  cellId: string | null  // null for bedrock
  isRoot: boolean
  stub: number           // hidden further neighbors (+n)
  compact: boolean
  flag?: 'UNVERIFIED' | 'INVALID' | null // sealed plates whose provenance did not verify
}
export interface LaidEdge { key: string; kind: EdgeKind; d: string }
export interface Overflow { column: ColumnName; x: number; y: number; count: number }
export interface HoodLayout { width: number; height: number; nodes: LaidNode[]; edges: LaidEdge[]; overflow: Overflow[] }

export const COLUMN_X: Record<ColumnName, number> = { callers2: 0.08, callers: 0.25, focus: 0.45, callees: 0.66, right: 0.88 }
export const HEX_R = { focus: 44, cell: 28, distant: 18, compact: 20 } as const
export const PLATE = { w: 116, h: 68, compactH: 40 } as const
export const TAB = { w: 96, h: 28 } as const
export const PAD_TOP = 56
export const PAD_BOTTOM = 72
const RIGHT_FULL_MAX = 4 // more right-column slots than this → compact plates
const MIN_CELL_STEP = 96 // tighter vertical spacing than this → compact hop-1 hexes

function spread(n: number, top: number, bottom: number): number[] {
  if (n === 0) return []
  const step = (bottom - top) / n
  return Array.from({ length: n }, (_, i) => top + step * (i + 0.5))
}

type Entry = Omit<LaidNode, 'x' | 'y' | 'column'>

function hexEntry(cell: Cell, kind: 'focus' | 'cell' | 'distant', sub: string, stub: number): Entry {
  const r = HEX_R[kind]
  return {
    key: cell.id, kind, w: 2 * r, h: 2 * r, label: cell.name,
    sub: cell.isRoot && kind !== 'focus' ? `ROOT · ${sub}` : sub,
    title: `${cell.name} · ${cell.shortHash}`, cellId: cell.id, isRoot: cell.isRoot, stub, compact: false,
  }
}

export function layoutHood(hood: Hood, width: number, height: number): HoodLayout {
  const top = PAD_TOP
  const bottom = height - PAD_BOTTOM
  const nodes: LaidNode[] = []
  const overflow: Overflow[] = []
  const colX = (c: ColumnName) => Math.round(width * COLUMN_X[c])

  const place = (column: ColumnName, entries: Entry[], hidden: number) => {
    const slots = entries.length + (hidden ? 1 : 0)
    const ys = spread(slots, top, bottom)
    const tight = slots > 0 && (bottom - top) / slots < MIN_CELL_STEP
    entries.forEach((e, i) => {
      const sized = tight && e.kind === 'cell'
        ? { ...e, w: 2 * HEX_R.compact, h: 2 * HEX_R.compact, compact: true }
        : e
      nodes.push({ ...sized, column, x: colX(column), y: ys[i] })
    })
    if (hidden) overflow.push({ column, x: colX(column), y: ys[ys.length - 1], count: hidden })
  }

  place('callers2', hood.callers2.items.map((c) => hexEntry(c, 'distant', 'hop 2 · caller', c.callers.length)), hood.callers2.hidden)
  place('callers', hood.callers.items.map((c) => hexEntry(c, 'cell', 'hop 1 · caller', 0)), hood.callers.hidden)
  nodes.push({ ...hexEntry(hood.focus, 'focus', 'ACTIVE CELL', 0), column: 'focus', x: colX('focus'), y: (top + bottom) / 2 })
  place('callees', hood.callees.items.map((c) => hexEntry(c, 'cell', 'hop 1 · callee', c.callees.length)), hood.callees.hidden)

  const rightHidden = hood.sealed.hidden + hood.bedrock.hidden
  const rightSlots = hood.sealed.items.length + hood.bedrock.items.length + (rightHidden ? 1 : 0)
  const compact = rightSlots > RIGHT_FULL_MAX
  const right: Entry[] = [
    ...hood.sealed.items.map((c): Entry => ({
      key: c.id, kind: 'sealed', w: PLATE.w, h: compact ? PLATE.compactH : PLATE.h, label: c.name,
      flag: provenanceFlag(c), sub: packageSub(c), title: `${c.name} · sealed · ${c.packageKey ?? ''}`,
      cellId: c.id, isRoot: false, stub: c.callees.length, compact,
    })),
    ...hood.bedrock.items.map((r): Entry => ({
      key: bedrockKey(r), kind: 'bedrock', w: TAB.w, h: TAB.h, label: r.op, sub: `RUNTIME · ${r.effect}`,
      title: `${r.contractId} · ${r.capLaw}`, cellId: null, isRoot: false, stub: 0, compact,
    })),
  ]
  place('right', right, rightHidden)
  for (const n of nodes) if (n.kind === 'bedrock') n.x = width - 8 - TAB.w / 2

  const byKey = new Map(nodes.map((n) => [n.key, n]))
  const edges: LaidEdge[] = []
  for (const e of hood.edges) {
    const a = byKey.get(e.from)
    const b = byKey.get(e.to)
    if (!a || !b) continue
    edges.push({ key: `${e.from}->${e.to}`, kind: e.kind, d: elbow(a.x + a.w / 2, a.y, b.x - b.w / 2, b.y) })
  }
  return { width, height, nodes, edges, overflow }
}
