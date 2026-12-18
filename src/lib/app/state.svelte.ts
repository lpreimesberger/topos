import { buildModel, type GraphModel } from '../graph/model'
import { GraphLoadError, parseGraph } from '../graph/load'
import { cellHash, parseHash, resolveCellRef } from './route'

export type InspectorTab = 'readout' | 'sexpr' | 'ports' | 'regions'

class AppState {
  model = $state.raw<GraphModel | null>(null)
  focusId = $state<string | null>(null)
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
    const ref = parseHash(location.hash)
    const cell = (ref ? resolveCellRef(m, ref) : null) ?? m.entry ?? m.cells[0] ?? null
    this.focusId = cell?.id ?? null
    // Canonicalise bare-name, legacy or stale links to name@hash in place (no new history entry).
    if (ref && cell && location.hash !== cellHash(cell)) {
      history.replaceState(history.state, '', cellHash(cell))
    }
  }

  go(cellId: string) {
    const c = this.model?.byId.get(cellId)
    if (!c) return
    const next = cellHash(c)
    if (location.hash !== next) {
      const depth = ((history.state as { toposDepth?: number } | null)?.toposDepth ?? 0) + 1
      history.pushState({ toposDepth: depth }, '', next)
    }
    this.syncFromHash()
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
