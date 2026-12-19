// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { EditorView, hoverTooltip } from '@codemirror/view'
import type { Extension } from '@codemirror/state'
import { EFFECTS, keywordHelp, type HelpEntry } from '../help/glossary'

const WORD = /[\w%@#?/.\-:]/

/** The s-expr word around `pos` in `line`, with its start/end offsets. */
export function wordAt(line: string, pos: number): { word: string; from: number; to: number } | null {
  let from = pos
  let to = pos
  while (from > 0 && WORD.test(line[from - 1])) from--
  while (to < line.length && WORD.test(line[to])) to++
  if (from === to) return null
  return { word: line.slice(from, to), from, to }
}

/** Help for a word; effect names inside the program's [ … ] list count too. */
export function helpFor(word: string): HelpEntry | null {
  const k = keywordHelp(word)
  if (k) return k
  if (EFFECTS[word] && word !== 'pure') return { term: `${word} effect`, body: `Permission to use ${EFFECTS[word]}.` }
  return null
}

function bubble(h: HelpEntry): HTMLElement {
  const el = document.createElement('div')
  el.className = 'tp-hint tp-hint-cm'
  const term = document.createElement('div')
  term.className = 'tp-hint-term'
  term.textContent = h.term
  const body = document.createElement('p')
  body.className = 'tp-hint-body'
  body.textContent = h.body
  el.append(term, body)
  return el
}

/** Hover a keyword, %var, @cell or effect name in the readout to see what it means. */
export function keywordHover(): Extension {
  return [
    hoverTooltip(
      (view, pos) => {
        const line = view.state.doc.lineAt(pos)
        const w = wordAt(line.text, pos - line.from)
        if (!w) return null
        const h = helpFor(w.word)
        if (!h) return null
        return { pos: line.from + w.from, end: line.from + w.to, above: false, create: () => ({ dom: bubble(h) }) }
      },
      { hoverTime: 350 },
    ),
    // The bubble draws itself; strip CodeMirror's default tooltip chrome.
    EditorView.theme({ '.cm-tooltip.cm-tooltip-hover': { background: 'none', border: 'none' } }),
  ]
}
