// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { buildModel, type GraphModel } from '../graph/model'
import { GraphLoadError, parseGraph } from '../graph/load'
import { parseRoute, resolveCellRef, routeHash, type StageMode } from './route'

export type InspectorTab = 'readout' | 'sexpr' | 'ports' | 'regions'

class AppState {
  model = $state.raw<GraphModel | null>(null)
  focusId = $state<string | null>(null)
  mode = $state<StageMode>('hood')
  hops = $state<1 | 2>(2)
  error = $state<string | null>(null)
  sourceLabel = $state('')
  inspectorTab = $state<InspectorTab>('readout')
  revealLine = $state<number | null>(null)
  theme = $state<'astrogation' | 'phosphor'>('astrogation')

  get focus() {
    return this.model && this.focusId ? (this.model.byId.get(this.focusId) ?? null) : null
  }

  load(text: string, label: string) {
    try {
      this.model = buildModel(parseGraph(text))
      this.sourceLabel = label
      this.error = null
      this.syncFromHash()
    } catch (e) {
      this.error = e instanceof GraphLoadError ? e.message : `Failed to load graph: ${(e as Error).message}`
    }
  }

  syncFromHash() {
    const m = this.model
    if (!m) return
    const route = parseRoute(location.hash)
    this.mode = route?.mode ?? 'hood'
    const cell = (route?.ref ? resolveCellRef(m, route.ref) : null) ?? m.entry ?? m.cells[0] ?? null
    this.focusId = cell?.id ?? null
    // Canonicalize bare-name, legacy or stale links to name@hash in place (no new history entry).
    if (route?.ref && cell) {
      const canon = routeHash(this.mode, cell)
      if (location.hash !== canon) history.replaceState(history.state, '', canon)
    }
  }

  private navigate(next: string) {
    if (location.hash !== next) {
      const depth = ((history.state as { toposDepth?: number } | null)?.toposDepth ?? 0) + 1
      history.pushState({ toposDepth: depth }, '', next)
    }
    this.syncFromHash()
  }

  /** Focus a cell. Keeps the current stage mode unless `mode` is given. */
  go(cellId: string, mode: StageMode = this.mode) {
    const c = this.model?.byId.get(cellId)
    if (!c) return
    this.navigate(routeHash(mode, c))
  }

  setMode(mode: StageMode) {
    if (!this.model) return
    this.navigate(routeHash(mode, this.focus))
  }

  /** Back within Topos only; never navigates out of the app. */
  back() {
    if (((history.state as { toposDepth?: number } | null)?.toposDepth ?? 0) > 0) history.back()
  }

  toggleTheme() {
    this.theme = this.theme === 'astrogation' ? 'phosphor' : 'astrogation'
    document.documentElement.dataset.theme = this.theme
  }
}

export const app = new AppState()
