// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EFFECTS, GLOSSARY, KEYWORDS, keywordHelp } from './glossary'
import { helpFor, wordAt } from '../readout/hover'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? sources(p) : /\.(svelte|ts)$/.test(n) && !n.endsWith('.test.ts') ? [p] : []
  })
}

describe('glossary', () => {
  it('has an entry for every data-hint key used in the UI', () => {
    const used = new Set<string>()
    for (const f of sources('src')) {
      const s = readFileSync(f, 'utf8')
      for (const m of s.matchAll(/data-hint="([^"{]+)"/g)) used.add(m[1])
      for (const m of s.matchAll(/data-hint="tab-\{t\.id\}"/g)) for (const t of ['readout', 'sexpr', 'ports', 'regions']) used.add(`tab-${t}`)
      for (const m of s.matchAll(/'(note-[a-z]+|linear)'/g)) used.add(m[1])
    }
    expect(used.size).toBeGreaterThan(25)
    const missing = [...used].filter((k) => !GLOSSARY[k])
    expect(missing).toEqual([])
  })

  it('keeps every entry short enough to read at a glance', () => {
    for (const e of [...Object.values(GLOSSARY), ...Object.values(KEYWORDS)]) expect(e.body.length).toBeLessThan(260)
  })

  it('covers every node head the readout highlights', () => {
    for (const k of ['program', 'const', 'prim', 'bedrock', 'periph', 'typed', 'call', 'spawn', 'gamma', 'theta', 'match', 'inject', 'par', 'seq', 'if', 'select', 'results', 'cap', 'buf'])
      expect(keywordHelp(k), k).not.toBeNull()
  })

  it('explains sigils', () => {
    expect(keywordHelp('%out2')?.term).toBe('%out2')
    expect(keywordHelp('@http/serve')?.body).toMatch(/another cell/i)
    expect(keywordHelp('?h1')).toBe(KEYWORDS.hole)
    expect(keywordHelp('add')).toBeNull()
  })
})

describe('readout hover', () => {
  it('finds the word under the pointer', () => {
    const line = '  (%out2 (bedrock stdout_write %out %msg))'
    expect(wordAt(line, line.indexOf('bedrock') + 3)?.word).toBe('bedrock')
    expect(wordAt(line, line.indexOf('%msg') + 1)?.word).toBe('%msg')
    expect(wordAt(line, 0)).toBeNull()
  })

  it('explains effect names but not unknown words', () => {
    expect(helpFor('fs')?.body).toContain(EFFECTS.fs)
    expect(helpFor('theta')?.term).toContain('theta')
    expect(helpFor('stdout_write')).toBeNull()
  })
})
