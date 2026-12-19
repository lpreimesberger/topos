// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
export type Dir = 'left' | 'right' | 'up' | 'down'
export interface NavPoint { key: string; x: number; y: number }

/** Nearest point in a direction; distance along the axis plus 2× off-axis drift. */
export function nearestInDirection(points: NavPoint[], fromKey: string, dir: Dir): string | null {
  const from = points.find((p) => p.key === fromKey)
  if (!from) return null
  let best: string | null = null
  let bestScore = Infinity
  for (const p of points) {
    if (p.key === fromKey) continue
    const dx = p.x - from.x
    const dy = p.y - from.y
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
    if (along <= 0.5) continue
    const score = along + 2 * across
    if (score < bestScore) {
      bestScore = score
      best = p.key
    }
  }
  return best
}
