// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { nearestInDirection } from './nav'

const nodes = [
  { key: 'a', x: 0, y: 0 },
  { key: 'b', x: 100, y: 0 },
  { key: 'c', x: 100, y: 80 },
  { key: 'd', x: -100, y: 10 },
]

describe('nearestInDirection', () => {
  it('moves right to the closest aligned node', () => expect(nearestInDirection(nodes, 'a', 'right')).toBe('b'))
  it('moves left', () => expect(nearestInDirection(nodes, 'a', 'left')).toBe('d'))
  it('moves down', () => expect(nearestInDirection(nodes, 'b', 'down')).toBe('c'))
  it('returns null when nothing is in that direction', () => expect(nearestInDirection(nodes, 'a', 'up')).toBeNull())
})
