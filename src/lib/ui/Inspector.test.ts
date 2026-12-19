// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/svelte'
import Inspector from './Inspector.svelte'
import { app } from '../app/state.svelte'
import { fixtureText } from '../../test/fixture'

describe('Inspector', () => {
  beforeEach(() => {
    location.hash = '#/cell/plain_stream_file'
    app.load(fixtureText(), 'fixture')
    app.inspectorTab = 'ports'
  })
  it('shows the cell header and effects', () => {
    render(Inspector)
    expect(screen.getByRole('heading', { name: 'plain_stream_file' })).toBeInTheDocument()
    expect(screen.getByText(/EFFECTS/)).toBeInTheDocument()
  })
  it('ports tab lists named ports and adjacency', () => {
    render(Inspector)
    expect(screen.getByText('%chunk')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'plain_send_file' })).toBeInTheDocument()
    expect(screen.getByText('binaric.fs.read/1')).toBeInTheDocument()
  })
  it('regions tab lists the theta body', async () => {
    render(Inspector)
    await fireEvent.click(screen.getByRole('tab', { name: 'REGIONS' }))
    expect(screen.getByRole('button', { name: /θ theta_body r1/ })).toBeInTheDocument()
  })
  it('shows sealed provenance for sealed cells', () => {
    location.hash = '#/cell/prims%2Fcut'
    app.syncFromHash()
    render(Inspector)
    expect(screen.getByText(/binaric-primitives-pure@1/)).toBeInTheDocument()
    expect(screen.getByText(/MIT/)).toBeInTheDocument()
  })
})
