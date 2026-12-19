// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { elbow } from './geometry'

describe('elbow', () => {
  it('is a straight line when y is equal', () => {
    expect(elbow(0, 0, 100, 0)).toBe('M0,0 H100')
  })
  it('routes horizontal-vertical-horizontal with rounded corners', () => {
    expect(elbow(0, 0, 100, 50)).toBe('M0,0 H44 Q50,0 50,6 V44 Q50,50 56,50 H100')
  })
  it('handles upward routes', () => {
    expect(elbow(0, 50, 100, 0)).toBe('M0,50 H44 Q50,50 50,44 V6 Q50,0 56,0 H100')
  })
})
