// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/svelte'
import { tick } from 'svelte'
import Hints from './Hints.svelte'

describe('Hints', () => {
  let target: HTMLSpanElement
  beforeEach(() => {
    vi.useFakeTimers()
    target = document.createElement('span')
    target.dataset.hint = 'effects'
    target.dataset.hintEffects = 'io fs'
    target.textContent = 'EFFECTS io fs'
    document.body.append(target)
  })
  afterEach(() => {
    target.remove()
    vi.useRealTimers()
  })

  it('shows the glossary entry after a short hover, and links it for screen readers', async () => {
    render(Hints)
    await fireEvent.pointerOver(target)
    expect(screen.queryByRole('tooltip')).toBeNull()
    await vi.advanceTimersByTimeAsync(400)
    await tick()
    const tip = screen.getByRole('tooltip')
    expect(tip.textContent).toMatch(/may touch outside itself/)
    expect(tip.textContent).toMatch(/files and directories/)
    expect(target.getAttribute('aria-describedby')).toBe('tp-hint')
  })

  it('hides on pointer leave and on Escape', async () => {
    render(Hints)
    await fireEvent.pointerOver(target)
    await vi.advanceTimersByTimeAsync(400)
    await fireEvent.pointerOut(target, { relatedTarget: document.body })
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(target.hasAttribute('aria-describedby')).toBe(false)

    await fireEvent.pointerOver(target)
    await vi.advanceTimersByTimeAsync(400)
    expect(screen.getByRole('tooltip')).toBeTruthy()
    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('ignores unknown keys', async () => {
    target.dataset.hint = 'no-such-key'
    render(Hints)
    await fireEvent.pointerOver(target)
    await vi.advanceTimersByTimeAsync(400)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
