// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
const f = (n: number) => Math.round(n * 10) / 10

/** Orthogonal "conduit" from (x1,y1) to (x2,y2): horizontal, vertical at the midpoint, horizontal. Rounded corners of radius r. */
export function elbow(x1: number, y1: number, x2: number, y2: number, r = 6): string {
  if (Math.abs(y2 - y1) < 0.5) return `M${f(x1)},${f(y1)} H${f(x2)}`
  const mx = (x1 + x2) / 2
  const dy = y2 > y1 ? 1 : -1
  const dx = x2 >= x1 ? 1 : -1
  const rr = Math.max(0, Math.min(r, Math.abs(y2 - y1) / 2, Math.abs(mx - x1)))
  return (
    `M${f(x1)},${f(y1)} H${f(mx - dx * rr)} Q${f(mx)},${f(y1)} ${f(mx)},${f(y1 + dy * rr)} ` +
    `V${f(y2 - dy * rr)} Q${f(mx)},${f(y2)} ${f(mx + dx * rr)},${f(y2)} H${f(x2)}`
  )
}
