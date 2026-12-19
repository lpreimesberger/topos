// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { bedrockBaseId, provenanceFlag, type Cell, type GraphModel } from '../graph/model'
import type { RegionGraphJson } from '../graph/schema'

export interface RegionBand { regionId: number; role: string; glyph: string; fromLine: number; toLine: number; depth: number }
export type NoteKind = 'bedrock' | 'sealed-call' | 'loop'
export interface LineNote { line: number; kind: NoteKind; text: string }
/** from/to are UTF-16 string indices into cell.raw.sexpr. */
export interface CallLink { from: number; to: number; targetId: string; sealed: boolean }
export interface Readout { bands: RegionBand[]; notes: LineNote[]; links: CallLink[] }

export const ROLE_GLYPH: Record<string, string> = {
  theta_body: 'θ', gamma_false: 'γ', gamma_true: 'γ', match_arm: 'μ', par_branch: '∥',
}

/** sexpr_span byte offsets are UTF-8; JS strings are UTF-16. */
export class ByteIndex {
  private bytes: Uint8Array
  private dec = new TextDecoder()
  constructor(text: string) {
    this.bytes = new TextEncoder().encode(text)
  }
  toChar(byte: number): number {
    return this.dec.decode(this.bytes.subarray(0, byte)).length
  }
  slice(start: number, end: number): string {
    return this.dec.decode(this.bytes.subarray(start, end))
  }
}

const CALL_TARGET = /\((?:call|spawn)\s+([@#][^\s()[\]]+)/
const RESULTS = /\(results\s+(%[^\s()]+)/g

export function buildReadout(cell: Cell, model: GraphModel): Readout {
  const sg = cell.raw
  const idx = new ByteIndex(sg.sexpr)
  const regionOfNode = new Map<number, number>()
  for (const r of sg.regions) for (const n of r.nodes) regionOfNode.set(n.id, r.id)
  const regionById = new Map(sg.regions.map((r) => [r.id, r]))

  const memo = new Map<number, number>()
  const depth = (r: RegionGraphJson): number => {
    if (r.parent_node === null) return -1 // the body itself
    const cached = memo.get(r.id)
    if (cached !== undefined) return cached
    const parent = regionById.get(regionOfNode.get(r.parent_node) ?? -1)
    const d = parent ? depth(parent) + 1 : 0
    memo.set(r.id, d)
    return d
  }

  const bands: RegionBand[] = []
  for (const r of sg.regions) {
    if (r.role === 'body' || !r.sexpr_span) continue
    bands.push({
      regionId: r.id, role: r.role, glyph: ROLE_GLYPH[r.role] ?? '◇',
      fromLine: r.sexpr_span.start_line, toLine: r.sexpr_span.end_line, depth: depth(r),
    })
  }

  const notes: LineNote[] = []
  const links: CallLink[] = []
  for (const r of sg.regions) {
    for (const n of r.nodes) {
      const span = n.sexpr_span
      if (!span) continue
      if (n.kind === 'bedrock' && n.contract_id) {
        notes.push({ line: span.end_line, kind: 'bedrock', text: `RUNTIME ${bedrockBaseId(n.contract_id)} · ${n.cap_law ?? ''}` })
      } else if ((n.kind === 'call' || n.kind === 'spawn') && n.call_target) {
        const text = idx.slice(span.start_byte, span.end_byte)
        const m = CALL_TARGET.exec(text)
        const target = model.byId.get(n.call_target)
        const sealed = !!n.call_target_sealed || target?.tier === 'sealed'
        if (m && target) {
          const from = idx.toChar(span.start_byte) + m.index + m[0].length - m[1].length
          links.push({ from, to: from + m[1].length, targetId: n.call_target, sealed })
        }
        if (sealed) {
          const flag = target ? provenanceFlag(target) : null
          notes.push({ line: span.start_line, kind: 'sealed-call', text: `SEALED ${target?.packageKey ?? 'package'}${flag ? ` · ${flag}` : ''}` })
        }
      } else if (n.kind === 'theta') {
        const body = regionById.get(n.child_regions[0])
        if (body?.sexpr_span) {
          const text = idx.slice(body.sexpr_span.start_byte, body.sexpr_span.end_byte)
          const all = [...text.matchAll(RESULTS)]
          const last = all[all.length - 1]
          if (last) notes.push({ line: body.sexpr_span.end_line, kind: 'loop', text: `⟲ while ${last[1]}` })
        }
      }
    }
  }
  notes.sort((a, b) => a.line - b.line)
  return { bands, notes, links }
}
