<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { EditorView, lineNumbers } from '@codemirror/view'
  import { EditorState } from '@codemirror/state'
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import { buildReadout } from '../readout/readout'
  import { sexprHighlight, sexprLanguage } from '../readout/sexpr-lang'
  import { readoutDecorations } from '../readout/decorations'
  import { keywordHover } from '../readout/hover'

  let { cell, decorated }: { cell: Cell; decorated: boolean } = $props()
  let host: HTMLDivElement
  let view: EditorView | null = null

  function makeState(c: Cell, deco: boolean) {
    const extensions = [
      lineNumbers(),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      sexprLanguage,
      sexprHighlight,
      keywordHover(),
    ]
    if (deco && app.model) extensions.push(readoutDecorations(buildReadout(c, app.model), (id) => app.go(id)))
    return EditorState.create({ doc: c.raw.sexpr, extensions })
  }

  $effect(() => {
    view = new EditorView({ parent: host })
    return () => {
      view?.destroy()
      view = null
    }
  })

  $effect(() => {
    view?.setState(makeState(cell, decorated))
  })

  $effect(() => {
    const ln = app.revealLine
    if (!view || ln === null) return
    const line = view.state.doc.line(Math.min(Math.max(1, ln), view.state.doc.lines))
    view.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'start' }) })
    app.revealLine = null
  })
</script>

<div class="readout" bind:this={host}></div>

<style>
  .readout { flex: 1; min-height: 0; overflow: hidden; }
  .readout :global(.cm-editor) { height: 100%; background: transparent; color: var(--tp-sx-text); font-size: var(--tp-fs-sm); }
  .readout :global(.cm-editor.cm-focused) { outline: 2px solid var(--tp-focus); outline-offset: -2px; }
  .readout :global(.cm-scroller) { font-family: var(--tp-font-mono); line-height: var(--tp-lh-code); }
  .readout :global(.cm-gutters) { background: transparent; border: 0; color: var(--tp-text-muted); }
  .readout :global(.cm-line) { position: relative; }
  .readout :global(.tp-band) { background: var(--tp-sx-region-band); box-shadow: inset 2px 0 0 var(--tp-sx-region-rule); }
  .readout :global(.tp-band-head::after) {
    content: attr(data-glyph); position: absolute; right: 8px; top: 0;
    color: var(--tp-sx-region-rule); font-weight: 700;
  }
  .readout :global(.tp-note) { color: var(--tp-text-muted); }
  .readout :global(.tp-note-bedrock) { color: var(--tp-bedrock); }
  .readout :global(.tp-note-sealed-call) { color: var(--tp-sealed); }
  .readout :global(.tp-note-loop) { color: var(--tp-focus); }
  .readout :global(.tp-link) { color: var(--tp-focus); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .readout :global(.tp-link-sealed) { color: var(--tp-sealed); }
</style>
