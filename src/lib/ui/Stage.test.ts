// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/svelte'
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
  it('switches to the bundle map and back with the mode bar', async () => {
    render(Stage)
    const hood = screen.getByRole('button', { name: 'Neighborhood' })
    const map = screen.getByRole('button', { name: 'Bundle map' })
    expect(hood).toHaveAttribute('aria-pressed', 'true')
    await fireEvent.click(map)
    expect(app.mode).toBe('map')
    expect(location.hash.startsWith('#/map/plain_stream_file@')).toBe(true)
    expect(map).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('region', { name: 'Bundle map' })).toBeInTheDocument()
    await fireEvent.click(hood)
    expect(location.hash.startsWith('#/cell/plain_stream_file@')).toBe(true)
  })
})
