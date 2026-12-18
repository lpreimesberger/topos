import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/svelte'
import Stage from './Stage.svelte'
import { app } from '../app/state.svelte'
import { fixtureText } from '../../test/fixture'

describe('Stage', () => {
  beforeEach(() => {
    location.hash = '#/cell/plain_stream_file'
    app.load(fixtureText(), 'fixture')
  })
  it('renders the focus cell, its caller chain and bedrock tabs', () => {
    render(Stage)
    expect(screen.getByRole('button', { name: /plain_stream_file, ACTIVE CELL/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /plain_send_file, hop 1 · caller/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /handle_plain, hop 2 · caller/ })).toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: /RUNTIME/ })).toHaveLength(2)
  })
  it('renders sealed plates for sealed callees', () => {
    location.hash = '#/cell/plain_send_file'
    app.syncFromHash()
    render(Stage)
    expect(screen.getByRole('button', { name: /prims\/contains, sealed/ })).toBeInTheDocument()
  })
})
