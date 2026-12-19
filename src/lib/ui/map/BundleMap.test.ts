// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/svelte'
import BundleMap from './BundleMap.svelte'
import { app } from '../../app/state.svelte'
import { fixtureText } from '../../../test/fixture'

describe('BundleMap', () => {
  beforeEach(() => {
    history.replaceState(null, '', '#/map/plain_stream_file')
    app.load(fixtureText(), 'fixture')
  })
  it('summarizes the bundle on the canvas', () => {
    render(BundleMap)
    expect(app.mode).toBe('map')
    expect(screen.getByRole('img', { name: 'Bundle map: 46 cells in 5 territories' })).toBeInTheDocument()
    expect(screen.getByText(/46 cells · 5 territories/i)).toBeInTheDocument()
  })
  it('lists runtime families in the dock and toggles one at a time', async () => {
    render(BundleMap)
    const dock = screen.getByRole('navigation', { name: 'Runtime families' })
    expect(dock.querySelectorAll('button')).toHaveLength(10)
    const fs = screen.getByRole('button', { name: /^fs/ })
    const net = screen.getByRole('button', { name: /^net/ })
    await fireEvent.click(fs)
    expect(fs).toHaveAttribute('aria-pressed', 'true')
    await fireEvent.click(net)
    expect(fs).toHaveAttribute('aria-pressed', 'false')
    expect(net).toHaveAttribute('aria-pressed', 'true')
    await fireEvent.click(net)
    expect(net).toHaveAttribute('aria-pressed', 'false')
  })
})
