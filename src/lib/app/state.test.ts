// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it, vi } from 'vitest'
import { app } from './state.svelte'
import { cellByName, fixtureText } from '../../test/fixture'

describe('app navigation', () => {
  it('go() pushes an in-app history entry and refocuses synchronously', () => {
    history.replaceState(null, '', '#')
    app.load(fixtureText(), 'fixture')
    app.go(cellByName('plain_stream_file').id)
    expect(app.focus?.name).toBe('plain_stream_file')
    expect(location.hash).toBe(`#/cell/plain_stream_file@${cellByName('plain_stream_file').hash!.slice(0, 12)}`)
    expect(history.state.toposDepth).toBe(1)
  })
  it('rewrites a bare-name link to name@hash without adding history', () => {
    history.replaceState({ toposDepth: 0 }, '', '#/cell/plain_send_file')
    app.syncFromHash()
    const c = cellByName('plain_send_file')
    expect(app.focus?.name).toBe('plain_send_file')
    expect(location.hash).toBe(`#/cell/plain_send_file@${c.hash!.slice(0, 12)}`)
    expect(history.state.toposDepth).toBe(0)
  })
  it('back() never leaves the app', () => {
    history.replaceState(null, '', '#/cell/serve_http')
    const spy = vi.spyOn(history, 'back')
    app.back()
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
  it('setMode switches to the map and keeps the focus cell', () => {
    history.replaceState(null, '', '#')
    app.load(fixtureText(), 'fixture')
    app.go(cellByName('plain_stream_file').id)
    app.setMode('map')
    expect(app.mode).toBe('map')
    expect(app.focus?.name).toBe('plain_stream_file')
    expect(location.hash.startsWith('#/map/plain_stream_file@')).toBe(true)
  })
  it('go() keeps the current mode unless one is given', () => {
    app.go(cellByName('pad2').id)
    expect(app.mode).toBe('map')
    expect(location.hash.startsWith('#/map/pad2@')).toBe(true)
    app.go(cellByName('pad2').id, 'hood')
    expect(app.mode).toBe('hood')
    expect(location.hash.startsWith('#/cell/pad2@')).toBe(true)
  })
  it('a bare #/map opens the map at the entry cell without rewriting the hash', () => {
    history.replaceState(null, '', '#/map')
    app.syncFromHash()
    expect(app.mode).toBe('map')
    expect(app.focus?.name).toBe('serve_http')
    expect(location.hash).toBe('#/map')
  })
})
