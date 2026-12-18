import { describe, expect, it, vi } from 'vitest'
import { app } from './state.svelte'
import { cellByName, fixtureText } from '../../test/fixture'

describe('app navigation', () => {
  it('go() pushes an in-app history entry and refocuses synchronously', () => {
    history.replaceState(null, '', '#')
    app.load(fixtureText(), 'fixture')
    app.go(cellByName('plain_stream_file').id)
    expect(app.focus?.name).toBe('plain_stream_file')
    expect(location.hash).toBe('#/cell/plain_stream_file')
    expect(history.state.toposDepth).toBe(1)
  })
  it('back() never leaves the app', () => {
    history.replaceState(null, '', '#/cell/serve_http')
    const spy = vi.spyOn(history, 'back')
    app.back()
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})
