<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { EFFECTS, GLOSSARY, type HelpEntry } from '../help/glossary'

  /**
   * One shared hover-help bubble. Any element with a data-hint attribute naming a glossary key
   * gets it on hover (after a short delay) or on keyboard focus. Optional:
   *   data-hint-effects="io fs"  lists what those effect names mean
   *   data-hint-detail="…"       one extra mono line (a full hash, a shortcut)
   */
  const DELAY_MS = 350
  const WARM_MS = 400 // after one bubble closes, the next opens without delay

  let entry = $state<HelpEntry | null>(null)
  let effects = $state<[string, string][]>([])
  let detail = $state('')
  let x = $state(0)
  let y = $state(0)
  let placed = $state(false)
  let bubble = $state<HTMLDivElement>()
  let anchor: HTMLElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let warmUntil = 0

  const hintOf = (t: EventTarget | null) =>
    t instanceof Element ? (t.closest('[data-hint]') as HTMLElement | null) : null

  async function show(a: HTMLElement) {
    const e = GLOSSARY[a.dataset.hint ?? '']
    if (!e) return
    anchor?.removeAttribute('aria-describedby')
    anchor = a
    entry = e
    effects = (a.dataset.hintEffects ?? '').split(/[\s·]+/).filter(Boolean).map((n) => [n, EFFECTS[n] ?? ''])
    detail = a.dataset.hintDetail ?? ''
    placed = false
    a.setAttribute('aria-describedby', 'tp-hint')
    await tick()
    place()
  }

  function place() {
    if (!anchor || !bubble) return
    const r = anchor.getBoundingClientRect()
    const w = bubble.offsetWidth
    const h = bubble.offsetHeight
    const m = 8
    x = Math.max(m, Math.min(r.left, innerWidth - w - m))
    y = r.bottom + 6 + h > innerHeight - m ? Math.max(m, r.top - h - 6) : r.bottom + 6
    placed = true
  }

  function hide() {
    clearTimeout(timer)
    if (!entry) return
    anchor?.removeAttribute('aria-describedby')
    anchor = null
    entry = null
    warmUntil = performance.now() + WARM_MS
  }

  onMount(() => {
    const over = (e: PointerEvent) => {
      const a = hintOf(e.target)
      if (!a || a === anchor) return
      clearTimeout(timer)
      if (entry || performance.now() < warmUntil) show(a)
      else timer = setTimeout(() => show(a), DELAY_MS)
    }
    const out = (e: PointerEvent) => {
      const a = hintOf(e.target)
      if (!a || (e.relatedTarget instanceof Node && a.contains(e.relatedTarget))) return
      clearTimeout(timer)
      if (a === anchor) hide()
    }
    const focusIn = (e: FocusEvent) => {
      const a = hintOf(e.target)
      if (a && a === e.target && (e.target as Element).matches(':focus-visible')) show(a)
    }
    const focusOut = () => { if (anchor && !anchor.matches(':hover')) hide() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide() }
    const away = () => hide()
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerout', out)
    document.addEventListener('focusin', focusIn)
    document.addEventListener('focusout', focusOut)
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('scroll', away, true)
    window.addEventListener('resize', away)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerout', out)
      document.removeEventListener('focusin', focusIn)
      document.removeEventListener('focusout', focusOut)
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('scroll', away, true)
      window.removeEventListener('resize', away)
    }
  })
</script>

{#if entry}
  <div
    id="tp-hint"
    class="tp-hint"
    class:placed
    role="tooltip"
    bind:this={bubble}
    style="left: {x}px; top: {y}px"
  >
    <div class="tp-hint-term">{entry.term}</div>
    <p class="tp-hint-body">{entry.body}</p>
    {#if effects.length}
      <dl class="tp-hint-list">
        {#each effects as [name, meaning] (name)}<dt>{name}</dt><dd>{meaning}</dd>{/each}
      </dl>
    {/if}
    {#if detail}<div class="tp-hint-detail">{detail}</div>{/if}
  </div>
{/if}

<style>
  .tp-hint { position: fixed; z-index: 100; pointer-events: none; visibility: hidden; }
  .tp-hint.placed { visibility: visible; }
</style>
