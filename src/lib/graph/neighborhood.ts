// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { BedrockRef, Cell, GraphModel } from './model'

export type EdgeKind = 'call' | 'sealed' | 'bedrock' | 'distant'
export interface HoodEdge { from: string; to: string; kind: EdgeKind }
export interface Column<T> { items: T[]; hidden: number }
export interface Hood {
  focus: Cell
  callers2: Column<Cell>
  callers: Column<Cell>
  callees: Column<Cell>   // local (white-box) callees
  sealed: Column<Cell>    // sealed callees
  bedrock: Column<BedrockRef>
  edges: HoodEdge[]
}

export const COLUMN_MAX = 8
export const RIGHT_MAX = 6

export const bedrockKey = (r: BedrockRef) => `br:${r.baseId}`

/** Keep at most `max` slots: when overflowing, show max-1 items and reserve one slot for "+n more". */
function cap<T>(all: T[], max: number): Column<T> {
  return all.length > max
    ? { items: all.slice(0, max - 1), hidden: all.length - (max - 1) }
    : { items: all, hidden: 0 }
}

export function neighborhood(model: GraphModel, focusId: string, hops: 1 | 2 = 2): Hood {
  const focus = model.byId.get(focusId)
  if (!focus) throw new Error(`Unknown cell ${focusId}`)
  const get = (id: string) => model.byId.get(id)!

  const callers = cap(focus.callers.filter((id) => id !== focus.id).map(get), COLUMN_MAX)
  const calleeCells = focus.callees.map(get)
  const callees = cap(calleeCells.filter((c) => c.tier === 'local'), COLUMN_MAX)
  const sealed = cap(calleeCells.filter((c) => c.tier === 'sealed'), RIGHT_MAX)
  const bedrock = cap(focus.bedrock, RIGHT_MAX)

  const shown = new Set([
    focus.id,
    ...callers.items.map((c) => c.id),
    ...callees.items.map((c) => c.id),
    ...sealed.items.map((c) => c.id),
  ])
  const second: Cell[] = []
  if (hops === 2) {
    for (const c of callers.items) {
      for (const id of c.callers) {
        if (shown.has(id) || second.some((x) => x.id === id)) continue
        second.push(get(id))
      }
    }
  }
  const callers2 = cap(second, COLUMN_MAX)

  const edges: HoodEdge[] = []
  for (const c2 of callers2.items)
    for (const c of callers.items)
      if (c.callers.includes(c2.id)) edges.push({ from: c2.id, to: c.id, kind: 'distant' })
  for (const c of callers.items) edges.push({ from: c.id, to: focus.id, kind: 'call' })
  for (const c of callees.items) edges.push({ from: focus.id, to: c.id, kind: 'call' })
  for (const c of sealed.items) edges.push({ from: focus.id, to: c.id, kind: 'sealed' })
  for (const r of bedrock.items) edges.push({ from: focus.id, to: bedrockKey(r), kind: 'bedrock' })

  return { focus, callers2, callers, callees, sealed, bedrock, edges }
}

/** Shortest call path root → … → cell (BFS from roots in model order). Returns [cell] if unreachable. */
export function rootPath(model: GraphModel, id: string): Cell[] {
  const prev = new Map<string, string | null>()
  const queue: string[] = []
  for (const r of model.roots) {
    prev.set(r.id, null)
    queue.push(r.id)
  }
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === id) break
    for (const next of model.byId.get(cur)!.callees) {
      if (prev.has(next)) continue
      prev.set(next, cur)
      queue.push(next)
    }
  }
  const target = model.byId.get(id)
  if (!target) return []
  if (!prev.has(id)) return [target]
  const path: Cell[] = []
  for (let at: string | null = id; at !== null; at = prev.get(at) ?? null) path.unshift(model.byId.get(at)!)
  return path
}
