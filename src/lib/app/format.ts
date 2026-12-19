// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import type { Cell } from '../graph/model'

export type Tone = 'ok' | 'muted' | 'danger'

export function signatureBadge(status: string | undefined): { tone: Tone; text: string } {
  if (status === undefined) return { tone: 'muted', text: 'NO BUNDLE' }
  const verified = /^verified \(([^)]*)\)/.exec(status)
  if (verified) return { tone: 'ok', text: `SIG ${verified[1].toUpperCase()} VERIFIED` }
  if (status === 'unsigned') return { tone: 'muted', text: 'UNSIGNED' }
  if (status.startsWith('invalid')) return { tone: 'danger', text: 'SIGNATURE INVALID' }
  return { tone: 'danger', text: 'SIGNATURE UNVERIFIED' }
}

export interface OpCounts { theta: number; gamma: number; match: number; par: number; bedrock: number; call: number; total: number }

export function opCounts(cell: Cell): OpCounts {
  const c: OpCounts = { theta: 0, gamma: 0, match: 0, par: 0, bedrock: 0, call: 0, total: 0 }
  for (const r of cell.raw.regions) {
    for (const n of r.nodes) {
      c.total++
      if (n.kind === 'theta') c.theta++
      else if (n.kind === 'gamma') c.gamma++
      else if (n.kind === 'match') c.match++
      else if (n.kind === 'par') c.par++
      else if (n.kind === 'bedrock') c.bedrock++
      else if (n.kind === 'call' || n.kind === 'spawn') c.call++
    }
  }
  return c
}

export function linearTypes(cell: Cell): string[] {
  const body = cell.raw.regions.find((r) => r.id === cell.raw.body_region)
  return [...new Set((body?.args ?? []).filter((p) => p.is_linear).map((p) => p.type))]
}

export function trunc(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
