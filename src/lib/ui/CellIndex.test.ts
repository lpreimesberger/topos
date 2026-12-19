// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/svelte'
import CellIndex from './CellIndex.svelte'
import { app } from '../app/state.svelte'
import { fixtureText } from '../../test/fixture'

describe('CellIndex', () => {
  beforeEach(() => {
    location.hash = ''
    app.load(fixtureText(), 'fixture')
  })
  it('lists roots, sealed packages and bedrock families', () => {
    render(CellIndex)
    expect(screen.getByRole('button', { name: /^serve_http\s/ })).toBeInTheDocument()
    expect(screen.getByText('binaric-http@2')).toBeInTheDocument()
    expect(screen.getByText('binaric.fs')).toBeInTheDocument()
  })
  it('filters by search', async () => {
    render(CellIndex)
    await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'stream' } })
    expect(screen.getByRole('button', { name: /plain_stream_file/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^serve_http\s/ })).toBeNull()
  })
  it('marks the focus cell as current', () => {
    render(CellIndex)
    expect(screen.getByRole('button', { name: /^serve_http\s/ })).toHaveAttribute('aria-current', 'true')
  })
})
