// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { linearTypes, opCounts, signatureBadge, trunc } from './format'
import { cellByName } from '../../test/fixture'

describe('format', () => {
  it('signatureBadge', () => {
    expect(signatureBadge('verified (ml-dsa-87)')).toEqual({ tone: 'ok', text: 'SIG ML-DSA-87 VERIFIED' })
    expect(signatureBadge('unsigned')).toEqual({ tone: 'muted', text: 'UNSIGNED' })
    expect(signatureBadge('invalid signature (treated as unsigned)')).toEqual({ tone: 'danger', text: 'SIGNATURE INVALID' })
    expect(signatureBadge('signature present, not verified (treated as unsigned)')).toEqual({ tone: 'danger', text: 'SIGNATURE UNVERIFIED' })
    expect(signatureBadge(undefined)).toEqual({ tone: 'muted', text: 'NO BUNDLE' })
  })
  it('opCounts', () => {
    expect(opCounts(cellByName('plain_stream_file'))).toMatchObject({ theta: 1, gamma: 0, bedrock: 2 })
  })
  it('linearTypes lists linear inputs of the body region', () => {
    expect(linearTypes(cellByName('plain_stream_file'))).toEqual(['(cap file)', '(cap conn)'])
  })
  it('trunc', () => {
    expect(trunc('abcdef', 4)).toBe('abc…')
    expect(trunc('abc', 4)).toBe('abc')
  })
})
