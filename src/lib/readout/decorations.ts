// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { Decoration, EditorView, WidgetType, keymap, type DecorationSet } from '@codemirror/view'
import { StateField, type Extension, type Range } from '@codemirror/state'
import type { LineNote, Readout, RegionBand } from './readout'

const LOCK_SVG =
  '<svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5.5" width="8" height="6" rx="1" fill="currentColor"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'

const NOTE_HINT: Record<LineNote['kind'], string> = { bedrock: 'note-runtime', 'sealed-call': 'note-sealed', loop: 'note-loop' }

class NoteWidget extends WidgetType {
  constructor(readonly note: LineNote) { super() }
  eq(other: NoteWidget) { return other.note.text === this.note.text && other.note.kind === this.note.kind }
  toDOM() {
    const el = document.createElement('span')
    el.className = `tp-note tp-note-${this.note.kind}`
    el.dataset.hint = NOTE_HINT[this.note.kind]
    el.append('  ↳ ')
    if (this.note.kind === 'sealed-call') {
      const icon = document.createElement('span')
      icon.innerHTML = LOCK_SVG // static markup, no data interpolated
      el.append(icon, ' ')
    }
    const text = document.createElement('span')
    text.textContent = this.note.text
    el.append(text)
    return el
  }
  ignoreEvent() { return false }
}

export function readoutDecorations(r: Readout, onNavigate: (cellId: string) => void): Extension {
  const field = StateField.define<DecorationSet>({
    create(state) {
      const doc = state.doc
      const out: Range<Decoration>[] = []
      // Deepest band wins per line.
      const lineBand = new Map<number, RegionBand>()
      for (const b of r.bands) {
        for (let ln = b.fromLine; ln <= Math.min(b.toLine, doc.lines); ln++) {
          const prev = lineBand.get(ln)
          if (!prev || prev.depth <= b.depth) lineBand.set(ln, b)
        }
      }
      for (const [ln, b] of lineBand) {
        out.push(
          Decoration.line({
            class: ln === b.fromLine ? 'tp-band tp-band-head' : 'tp-band',
            attributes: { 'data-glyph': b.glyph, style: `--tp-depth:${b.depth}` },
          }).range(doc.line(ln).from),
        )
      }
      for (const n of r.notes) {
        if (n.line < 1 || n.line > doc.lines) continue
        out.push(Decoration.widget({ widget: new NoteWidget(n), side: 1 }).range(doc.line(n.line).to))
      }
      for (const l of r.links) {
        if (l.to > doc.length) continue
        out.push(
          Decoration.mark({
            class: l.sealed ? 'tp-link tp-link-sealed' : 'tp-link',
            attributes: { 'data-target': l.targetId, title: 'Open cell' },
          }).range(l.from, l.to),
        )
      }
      return Decoration.set(out, true)
    },
    update: (v) => v,
    provide: (f) => EditorView.decorations.from(f),
  })
  return [
    field,
    keymap.of([
      {
        key: 'Enter',
        run(view) {
          const pos = view.state.selection.main.head
          const link = r.links.find((l) => pos >= l.from && pos <= l.to)
          if (!link) return false
          onNavigate(link.targetId)
          return true
        },
      },
    ]),
    EditorView.domEventHandlers({
      click(e) {
        const el = (e.target as HTMLElement).closest('[data-target]')
        if (!el) return false
        onNavigate(el.getAttribute('data-target')!)
        return true
      },
    }),
  ]
}
