// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const KEYWORDS = new Set([
  'program', 'const', 'prim', 'bedrock', 'periph', 'typed', 'call', 'spawn', 'gamma', 'theta',
  'match', 'inject', 'par', 'seq', 'if', 'select', 'results', 'branch', 'arm', 'hole',
])
const LINEAR = new Set(['cap', 'buf'])

interface S { bracket: number }

/** Minimal tokenizer for the Binaric s-expr projection. Display only, not a parser. */
export const sexprLanguage = StreamLanguage.define<S>({
  name: 'binaric-sexpr',
  startState: () => ({ bracket: 0 }),
  token(stream, state) {
    if (stream.eatSpace()) return null
    if (stream.peek() === ';') { stream.skipToEnd(); return 'comment' }
    if (stream.match(/^#x"[^"]*"/)) return 'string'
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string'
    if (stream.match('[')) { state.bracket++; return null }
    if (stream.match(']')) { state.bracket = Math.max(0, state.bracket - 1); return null }
    if (stream.match(/^%[\w.]+/)) return 'variableName'
    if (stream.match(/^[@#][\w/.\-]+/)) return 'link'
    if (stream.match(/^\?\w+/)) return 'invalid'
    if (stream.match(/^-?\d+\b/)) return 'number'
    if (stream.match(/^->/)) return 'operator'
    const w = stream.match(/^[A-Za-z_][\w/.\-]*/) as RegExpMatchArray | null
    if (w) {
      if (state.bracket > 0) return 'atom'
      if (w[0] === 'true' || w[0] === 'false') return 'bool'
      if (KEYWORDS.has(w[0])) return 'keyword'
      if (LINEAR.has(w[0])) return 'typeName'
      return null
    }
    stream.next()
    return null
  },
})

export const sexprHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.keyword, color: 'var(--tp-sx-keyword)' },
    { tag: t.comment, color: 'var(--tp-sx-comment)' },
    { tag: t.string, color: 'var(--tp-sx-string)' },
    { tag: t.variableName, color: 'var(--tp-sx-var)' },
    { tag: t.number, color: 'var(--tp-sx-number)' },
    { tag: t.bool, color: 'var(--tp-sx-number)' },
    { tag: t.typeName, color: 'var(--tp-sx-cap)', textDecoration: 'underline dotted', textUnderlineOffset: '3px' },
    { tag: t.atom, color: 'var(--tp-sx-effect)' },
    { tag: t.link, color: 'var(--tp-focus)' },
    { tag: t.invalid, color: 'var(--tp-hole)', outline: '1px dashed var(--tp-hole)' },
  ]),
)
