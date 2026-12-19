// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { drawMap, FALLBACK_COLORS, type DrawState } from './draw'
import { buildTerritories } from './territories'
import { packTerritories } from './pack'
import { fitAll, focusCamera } from './camera'
import { detailFor } from './lod'
import { cellByName, fixtureModel } from '../../test/fixture'

/** Records every method call; property writes are kept so reads see them. */
function recorder() {
  const calls: { name: string; args: unknown[] }[] = []
  const props: Record<string, unknown> = {}
  const ctx = new Proxy(props, {
    get(t, p: string) {
      if (p in t) return t[p]
      if (p === 'measureText') return (s: string) => ({ width: s.length * 6 })
      return (...args: unknown[]) => {
        calls.push({ name: p, args })
      }
    },
    set(t, p: string, v) {
      t[p] = v
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

const m = fixtureModel()
const tm = buildTerritories(m)
const layout = packTerritories(tm)
const texts = (calls: { name: string; args: unknown[] }[]) => calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]))

function state(cam: DrawState['cam'], extra: Partial<DrawState> = {}): DrawState {
  return {
    cam, vw: 1000, vh: 700, detail: detailFor(cam.k), focusId: null, hoverId: null,
    hoverTerritory: null, cursorTerritory: null, highlight: null, overlay: false, ...extra,
  }
}

describe('drawMap', () => {
  it('draws territory labels and counts when zoomed out', () => {
    const { ctx, calls } = recorder()
    drawMap(ctx, layout, m, state(fitAll(layout, 1000, 700)), FALLBACK_COLORS)
    const t = texts(calls)
    expect(t).toContain('serve_http')
    expect(t).toContain('shared')
    expect(t).toContain('22')
  })
  it('draws cell names at the cells level unless the SVG overlay does', () => {
    const cam = focusCamera(layout, cellByName('plain_stream_file').id, 1000, 700)!
    const a = recorder()
    drawMap(a.ctx, layout, m, state(cam), FALLBACK_COLORS)
    // Names are truncated to the on-screen pitch, so match the start.
    expect(texts(a.calls).some((t) => t.startsWith('plain_st'))).toBe(true)
    const b = recorder()
    drawMap(b.ctx, layout, m, state(cam, { overlay: true }), FALLBACK_COLORS)
    expect(texts(b.calls).some((t) => t.startsWith('plain_st'))).toBe(false)
  })
  it('survives hover, highlight and a territory cursor', () => {
    const id = cellByName('parse_request').id
    const cam = focusCamera(layout, id, 1000, 700)!
    const { ctx } = recorder()
    expect(() =>
      drawMap(ctx, layout, m, state(cam, { hoverId: id, focusId: id, highlight: new Set([id]), cursorTerritory: tm.territories[0].key }), FALLBACK_COLORS),
    ).not.toThrow()
  })
})
