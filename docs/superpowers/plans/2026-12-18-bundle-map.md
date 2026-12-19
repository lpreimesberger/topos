<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Bundle Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `BUNDLE MAP` stage mode: every cell of the bundle grouped into territories, on a pan/zoom canvas with level-of-detail that scales to thousands of cells, used as a launchpad into `NEIGHBORHOOD`.

**Architecture:** Pure TypeScript in `src/lib/map/` does the work, and each module is unit-tested:
- `territories.ts`: assignment, depth, rows, conduits, runtime dock.
- `pack.ts`: world-coordinate layout.
- `camera.ts`: pan/zoom maths.
- `lod.ts`: detail level and visible-cell culling.
- `hit.ts`: pointer hit-testing.
- `draw.ts`: Canvas 2D rendering.

`BundleMap.svelte` owns the camera and input. It draws to one `<canvas>` and adds an SVG overlay that reuses `HexCell` / `SealedPlate` when 100 or fewer cells are visible. `Stage.svelte` becomes a mode bar wrapped around `Neighborhood.svelte` (the old Stage, moved unchanged) or `BundleMap.svelte`. The mode lives in the URL hash (`#/map/<name@hash>`).

**Tech Stack:** Svelte 5 (runes), TypeScript, Vite, Vitest + jsdom + @testing-library/svelte. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-18-bundle-map-design.md`

---

## Read before starting (every task)

1. **Design law:** `design-system/topos/MASTER.md` and `design-system/topos/tokens.css` are sealed. **Never edit either file.**
   - Components use only `var(--tp-*)` tokens: no raw hex, no `--ast-*`.
   - `draw.ts` is the one exception. It reads tokens with `getComputedStyle` and may contain hex fallbacks.
   - Run `sha256sum -c design-system/topos/SEAL.sha256` before you start. If it fails, STOP and report.
2. **Vocabulary:** bundle, graph, cell, sealed cell, bedrock/runtime, territory (a group of cells on the map), conduit (an aggregated line between territories).
3. **Fixture facts** (`public/samples/bhttpd.graph.json`):
   - 46 cells; roots `serve_http` and `serve_https`.
   - No local cell has a `/` prefix.
   - Expected territories: `serve_http` 6, `serve_https` 6, `shared` 22, `binaric-http@2` 4, `binaric-primitives-pure@1` 8.
   - 10 bedrock families.
4. Git: branch `main` (not production; the user approved committing to it). Stage files **by explicit path** only. Never stage `lcars.webp`, `theme.jpeg`, `*.bnr`, `.claude/`, `.playwright-mcp/`, or `public/samples/synthetic-*.json`.
5. Commands: `npx vitest run <file>` for one file, `npm test` for all, `npm run check` for types. Node is 22.11, so Vite prints an engine warning. Ignore it.
6. Copy code **exactly** as written. If something does not compile or a test fails, STOP and report the exact error instead of improvising.

## File map

| File | Responsibility |
|---|---|
| `src/lib/app/route.ts` (modify) | `routeHash` / `parseRoute` with a stage mode |
| `src/lib/app/state.svelte.ts` (modify) | `mode`, `go(id, mode?)`, `setMode()` |
| `scripts/synthetic.mjs` | deterministic schema-v1 graph generator (3,000 cells) |
| `src/test/tiny.ts` | build small hand-written models in tests |
| `src/lib/map/territories.ts` | territories, depth, rows, conduits, dock |
| `src/lib/map/pack.ts` | world layout of territories and cells |
| `src/lib/map/camera.ts` | camera maths, fit/focus/fly helpers |
| `src/lib/map/lod.ts` | detail level, visible cells |
| `src/lib/map/hit.ts` | hit-testing |
| `src/lib/map/draw.ts` | canvas rendering + token colors |
| `src/lib/ui/Neighborhood.svelte` | the old `Stage.svelte`, moved without changes |
| `src/lib/ui/Stage.svelte` (rewrite) | mode bar + body |
| `src/lib/ui/map/BundleMap.svelte` | canvas, camera, input, SVG overlay |
| `src/lib/ui/map/MapDock.svelte` | runtime family toggles |

---

### Task 1: Routing with a stage mode

**Files:**
- Modify: `src/lib/app/route.ts` (full replacement below)
- Modify: `src/lib/app/state.svelte.ts` (full replacement below)
- Test: `src/lib/app/route.test.ts` (append), `src/lib/app/state.test.ts` (append)

- [ ] **Step 1: Append failing tests to `src/lib/app/route.test.ts`.** Add the import line to the top import block and the `describe` at the end of the file:

```ts
import { parseRoute, routeHash } from './route'
```

```ts
describe('routes with a stage mode', () => {
  const cell = { name: 'prims/cut', hash: 'abcdef0123456789ff' }
  it('writes hood and map routes', () => {
    expect(routeHash('hood', cell)).toBe('#/cell/prims%2Fcut@abcdef012345')
    expect(routeHash('map', cell)).toBe('#/map/prims%2Fcut@abcdef012345')
    expect(routeHash('map', null)).toBe('#/map')
  })
  it('parses the mode and the ref', () => {
    expect(parseRoute('#/map/prims%2Fcut@abcdef012345')).toEqual({ mode: 'map', ref: { name: 'prims/cut', hash: 'abcdef012345' } })
    expect(parseRoute('#/cell/x')).toEqual({ mode: 'hood', ref: { name: 'x', hash: null } })
    expect(parseRoute('#/map')).toEqual({ mode: 'map', ref: null })
    expect(parseRoute('#/cell')).toBeNull()
    expect(parseRoute('#/elsewhere')).toBeNull()
    expect(parseRoute('#/map/%E0%A4%A')).toBeNull()
  })
})
```

- [ ] **Step 2: Append failing tests to `src/lib/app/state.test.ts`**, inside the existing `describe('app navigation', …)` block, before its closing `})`:

```ts
  it('setMode switches to the map and keeps the focus cell', () => {
    history.replaceState(null, '', '#')
    app.load(fixtureText(), 'fixture')
    app.go(cellByName('plain_stream_file').id)
    app.setMode('map')
    expect(app.mode).toBe('map')
    expect(app.focus?.name).toBe('plain_stream_file')
    expect(location.hash.startsWith('#/map/plain_stream_file@')).toBe(true)
  })
  it('go() keeps the current mode unless one is given', () => {
    app.go(cellByName('pad2').id)
    expect(app.mode).toBe('map')
    expect(location.hash.startsWith('#/map/pad2@')).toBe(true)
    app.go(cellByName('pad2').id, 'hood')
    expect(app.mode).toBe('hood')
    expect(location.hash.startsWith('#/cell/pad2@')).toBe(true)
  })
  it('a bare #/map opens the map at the entry cell without rewriting the hash', () => {
    history.replaceState(null, '', '#/map')
    app.syncFromHash()
    expect(app.mode).toBe('map')
    expect(app.focus?.name).toBe('serve_http')
    expect(location.hash).toBe('#/map')
  })
```

- [ ] **Step 3: Run `npx vitest run src/lib/app` and confirm the new tests fail.** Expected: failures mention `parseRoute`/`routeHash` not exported, or `setMode` not a function.

- [ ] **Step 4: Replace `src/lib/app/route.ts` with:**

```ts
import type { Cell, GraphModel } from '../graph/model'

export type StageMode = 'hood' | 'map'

/** A parsed `<name>@<hash-prefix>` cell reference. Either part may be absent. */
export interface CellRef {
  name: string | null
  hash: string | null
}

export interface Route {
  mode: StageMode
  ref: CellRef | null
}

const HASH_LEN = 12
const BASE: Record<StageMode, string> = { hood: '#/cell', map: '#/map' }

function refText(cell: Pick<Cell, 'name' | 'hash'>): string {
  const name = encodeURIComponent(cell.name)
  return cell.hash ? `${name}@${cell.hash.slice(0, HASH_LEN)}` : name
}

/** Name for readability, short hash for identity (names can repeat; hashes change on edit). */
export function routeHash(mode: StageMode, cell: Pick<Cell, 'name' | 'hash'> | null): string {
  return cell ? `${BASE[mode]}/${refText(cell)}` : BASE[mode]
}

export function cellHash(cell: Pick<Cell, 'name' | 'hash'>): string {
  return routeHash('hood', cell)
}

function parseRef(encoded: string): CellRef | null {
  let raw: string
  try {
    raw = decodeURIComponent(encoded)
  } catch {
    return null
  }
  const at = /^(.*)@([0-9a-f]{6,})$/i.exec(raw)
  if (at) return { name: at[1] || null, hash: at[2].toLowerCase() }
  // Bare ref: a name, or (legacy) a full/partial hash.
  return { name: raw, hash: null }
}

/** `#/cell/<ref>` → hood, `#/map[/<ref>]` → map. Anything else (or a malformed ref) → null. */
export function parseRoute(hash: string): Route | null {
  const m = /^#\/(cell|map)(?:\/(.+))?$/.exec(hash)
  if (!m) return null
  const mode: StageMode = m[1] === 'map' ? 'map' : 'hood'
  if (!m[2]) return mode === 'map' ? { mode, ref: null } : null
  const ref = parseRef(m[2])
  return ref ? { mode, ref } : null
}

export function parseHash(hash: string): CellRef | null {
  return parseRoute(hash)?.ref ?? null
}

function byHashPrefix(model: GraphModel, prefix: string, name: string | null): Cell | undefined {
  if (prefix.length < 6) return undefined
  const hits = model.cells.filter((c) => c.hash?.startsWith(prefix))
  return hits.find((c) => c.name === name) ?? (hits.length === 1 ? hits[0] : undefined)
}

/** Hash wins; a stale hash falls back to the name, so links survive edits in phase 2. */
export function resolveCellRef(model: GraphModel, ref: CellRef): Cell | null {
  if (ref.hash) {
    const hit = byHashPrefix(model, ref.hash, ref.name)
    if (hit) return hit
  }
  if (!ref.name) return null
  return (
    model.byName.get(ref.name) ??
    model.byId.get(ref.name) ??
    (/^[0-9a-f]+$/i.test(ref.name) ? byHashPrefix(model, ref.name.toLowerCase(), null) : undefined) ??
    null
  )
}
```

- [ ] **Step 5: Replace `src/lib/app/state.svelte.ts` with:**

```ts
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
```

- [ ] **Step 6: Run `npm test` and `npm run check`.** Expected: all tests pass, and svelte-check reports 0 errors and 0 warnings.

- [ ] **Step 7: Commit**

```bash
git add src/lib/app/route.ts src/lib/app/route.test.ts src/lib/app/state.svelte.ts src/lib/app/state.test.ts
git commit -m "feat(route): stage mode in the hash (#/map/<ref>), app.setMode and mode-preserving go()"
```

---

### Task 2: Test helpers and synthetic large graph

**Files:**
- Create: `scripts/synthetic.mjs`
- Create: `src/test/tiny.ts`
- Create: `src/test/synthetic.test.ts`
- Modify: `src/test-setup.ts` (append a canvas stub)
- Modify: `package.json` (add a script)
- Modify: `.gitignore` (append a line)

- [ ] **Step 1: Create `scripts/synthetic.mjs`:**

```js
// Deterministic schema-v1 graph generator for scale testing the bundle map.
// Usage: node scripts/synthetic.mjs [out.json] [cells]
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const WORDS = ['parse', 'emit', 'scan', 'fold', 'pack', 'route', 'frame', 'check', 'merge', 'split', 'load', 'store', 'send', 'recv', 'hash', 'sign', 'open', 'close', 'read', 'write', 'map', 'walk', 'sort', 'find', 'trim', 'join', 'encode', 'decode', 'alloc', 'flush']
const PREFIXES = ['auth', 'cache', 'cfg', 'fs', 'http', 'json', 'log', 'metrics', 'net', 'router', 'sched', 'sql', 'tls', 'util', 'ws', 'xml']
// [package, seq, name prefix, weight]
const PACKAGES = [['binaric-primitives-pure', 1, 'prims', 5], ['binaric-http', 2, 'http', 2], ['binaric-json', 4, 'json', 2], ['binaric-crypto', 1, 'crypto', 1]]
const FAMILIES = [['fs', 'preserve'], ['net', 'preserve'], ['tls', 'preserve'], ['clock', 'pure'], ['crypto', 'pure'], ['chan', 'preserve'], ['conn', 'preserve'], ['stream', 'preserve'], ['listener', 'consume'], ['compress', 'pure'], ['proc', 'preserve'], ['env', 'pure']]
const OPS = ['open', 'read', 'write', 'close', 'now', 'send']

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function synthetic({ cells = 3000, roots = 12, seed = 7 } = {}) {
  const rand = rng(seed)
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const hex = () => {
    let s = ''
    for (let i = 0; i < 8; i++) s += Math.floor(rand() * 0x100000000).toString(16).padStart(8, '0')
    return s
  }
  const totalW = PACKAGES.reduce((s, p) => s + p[3], 0)
  const pickPkg = () => {
    let r = rand() * totalW
    for (const p of PACKAGES) if ((r -= p[3]) < 0) return p
    return PACKAGES[0]
  }

  const nSealed = Math.round(cells * 0.17)
  const nLocal = cells - nSealed
  const specs = []
  for (let i = 0; i < nLocal; i++) {
    const root = i < roots
    const group = root ? null : rand() < 0.55 ? pick(PREFIXES) : null
    const base = root ? `main_${i}` : `${pick(WORDS)}_${pick(WORDS)}_${i}`
    specs.push({ i, root, group, pkg: null, name: group ? `${group}/${base}` : base, hash: hex() })
  }
  for (let i = 0; i < nSealed; i++) {
    const pkg = pickPkg()
    specs.push({ i: nLocal + i, root: false, group: pkg[2], pkg, name: `${pkg[2]}/${pick(WORDS)}_${i}`, hash: hex() })
  }

  // Index lists per group, ascending, so calls can only go forward (a DAG).
  const byGroup = new Map()
  for (const s of specs) {
    const key = s.pkg ? `pkg:${s.pkg[0]}` : `grp:${s.group}`
    if (!byGroup.has(key)) byGroup.set(key, [])
    byGroup.get(key).push(s.i)
  }
  const localIdx = specs.filter((s) => !s.pkg).map((s) => s.i)
  const sealedIdx = specs.filter((s) => s.pkg).map((s) => s.i)
  const after = (list, i) => {
    let lo = 0, hi = list.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (list[mid] <= i) lo = mid + 1
      else hi = mid
    }
    return lo < list.length ? list[lo + Math.floor(rand() * (list.length - lo))] : undefined
  }

  const subgraphs = specs.map((s) => {
    const targets = new Set()
    const k = s.root ? 8 : s.pkg ? Math.floor(rand() * 3) : 1 + Math.floor(rand() * 8)
    for (let n = 0; n < k; n++) {
      let t
      const r = rand()
      if (s.pkg) t = after(byGroup.get(`pkg:${s.pkg[0]}`), s.i)
      else if (s.root || r < 0.25) t = after(localIdx, s.i)
      else if (r < 0.85) t = after(byGroup.get(`grp:${s.group}`), s.i)
      else t = after(sealedIdx, s.i)
      if (t !== undefined && t !== s.i) targets.add(t)
    }
    const bedrock = []
    if (!s.pkg && rand() < 0.25) {
      const n = 1 + Math.floor(rand() * 2)
      for (let b = 0; b < n; b++) bedrock.push([pick(FAMILIES), pick(OPS)])
    }

    // s-expr text with one line per op; spans are 1-based lines/cols, 0-based byte offsets.
    const lines = [`(program [] () -> () ; r0`]
    const nodes = []
    const span = (text) => {
      const line = lines.length + 1
      const start = lines.reduce((sum, l) => sum + l.length + 1, 0)
      lines.push(text)
      return { start_line: line, start_col: 3, end_line: line, end_col: text.length + 1, start_byte: start + 2, end_byte: start + text.length }
    }
    const out = (j) => [{ index: 0, name: `%r${j}`, type: 'i64', is_linear: false, cap_resource: null }]
    let j = 0
    for (const t of targets) {
      const tgt = specs[t]
      nodes.push({
        id: j, kind: 'call', label: `call ${tgt.name}`, sexpr_span: span(`  (%r${j} (call #${tgt.hash.slice(0, 12)}))`),
        child_regions: [], inputs: [], outputs: out(j), is_linear_touching: false,
        provenance: { subgraph: s.hash, region: 0, node: j },
        call_target: tgt.hash, call_target_name: tgt.name, call_target_sealed: !!tgt.pkg,
      })
      j++
    }
    for (const [[fam, law], op] of bedrock) {
      nodes.push({
        id: j, kind: 'bedrock', label: `bedrock ${fam}_${op}`, sexpr_span: span(`  (%r${j} (bedrock ${fam}_${op}))`),
        child_regions: [], inputs: [], outputs: out(j), is_linear_touching: false,
        provenance: { subgraph: s.hash, region: 0, node: j },
        bedrock: `${fam}_${op}`, contract_id: `binaric.${fam}.${op}/1`, effect: fam, cap_law: law,
      })
      j++
    }
    lines.push(')')
    const sexpr = lines.join('\n')
    return {
      hash: s.hash,
      name: s.name,
      is_root: s.root,
      sealed: !!s.pkg,
      ...(s.pkg ? { origin: { kind: 'package', package: s.pkg[0], seq: s.pkg[1], author_fingerprint: 'a1b2c3d4e5f6a7b8', bundle_id: 'synthetic', license: 'MIT' } } : {}),
      declared_effects: 0,
      declared_effect_names: [],
      derived_effects: null,
      derived_effect_names: [],
      body_region: 0,
      sexpr,
      var_names: {},
      call_targets: [...targets].map((t) => specs[t].hash),
      regions: [{
        id: 0, parent_node: null, role: 'body',
        sexpr_span: { start_line: 1, start_col: 1, end_line: lines.length, end_col: 2, start_byte: 0, end_byte: sexpr.length },
        args: [], results: [], nodes, edges: [],
      }],
    }
  })

  const rootSpecs = specs.filter((s) => s.root)
  return {
    schema_version: 1,
    source_kind: 'bundle',
    bundle: {
      bundle_id: 'synthetic', bundle_version: 1, hash_version: 3, file_bytes: 0,
      signature_status: 'unsigned', sidecars_present: [],
      roots: rootSpecs.map((s) => ({ name: s.name, hash: s.hash, imports: { contracts: [], entry_caps: [], effects: 0 } })),
      names: specs.map((s) => ({ name: s.name, hash: s.hash })),
    },
    entry: rootSpecs[0]?.hash ?? null,
    subgraphs,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? 'public/samples/synthetic-3000.graph.json'
  const n = Number(process.argv[3] ?? 3000)
  writeFileSync(out, JSON.stringify(synthetic({ cells: n })))
  console.log(`wrote ${out} (${n} cells)`)
}
```

- [ ] **Step 2: Create `src/test/tiny.ts`:**

```ts
import { buildModel, type GraphModel } from '../lib/graph/model'
import type { GraphJsonDocument, SubgraphGraphJson } from '../lib/graph/schema'

export interface TinyCell {
  name: string | null
  calls?: string[]   // names of callees
  root?: boolean
  sealed?: string    // package name (seq 1); a sealed cell with '' has no origin
}

/** Hand-written models for edge cases. Hashes are the index in hex, zero-padded to 64 chars. */
export function tinyModel(cells: TinyCell[]): GraphModel {
  const hashOf = (i: number) => `${i.toString(16).padStart(4, '0')}${'0'.repeat(60)}`
  const byName = new Map(cells.map((c, i) => [c.name, hashOf(i)]))
  const subgraphs: SubgraphGraphJson[] = cells.map((c, i) => ({
    hash: hashOf(i),
    name: c.name,
    is_root: !!c.root,
    sealed: c.sealed !== undefined,
    ...(c.sealed
      ? { origin: { kind: 'package' as const, package: c.sealed, seq: 1, author_fingerprint: '00', bundle_id: 'b', license: 'MIT' } }
      : {}),
    declared_effects: 0,
    declared_effect_names: [],
    derived_effects: null,
    derived_effect_names: [],
    body_region: 0,
    sexpr: '()',
    call_targets: (c.calls ?? []).map((n) => {
      const h = byName.get(n)
      if (!h) throw new Error(`tinyModel: unknown callee ${n}`)
      return h
    }),
    regions: [{ id: 0, parent_node: null, role: 'body', args: [], results: [], nodes: [], edges: [] }],
  }))
  const doc: GraphJsonDocument = { schema_version: 1, source_kind: 'sexpr', entry: null, subgraphs }
  return buildModel(doc)
}
```

- [ ] **Step 3: Create `src/test/synthetic.test.ts`:**

```ts
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS module without types
import { synthetic } from '../../scripts/synthetic.mjs'
import { parseGraph } from '../lib/graph/load'
import { buildModel } from '../lib/graph/model'
import { tinyModel } from './tiny'

describe('synthetic graph', () => {
  it('is a valid, deterministic schema-v1 graph at scale', () => {
    const text = JSON.stringify(synthetic())
    expect(JSON.stringify(synthetic())).toBe(text)
    const m = buildModel(parseGraph(text))
    expect(m.cells).toHaveLength(3000)
    expect(m.roots).toHaveLength(12)
    const edges = m.cells.reduce((s, c) => s + c.callees.length, 0)
    expect(edges).toBeGreaterThan(8000)
    expect(edges).toBeLessThan(16000)
    expect(m.packages.size).toBe(4)
    expect(m.bedrockFamilies.size).toBeGreaterThan(8)
  })
})

describe('tinyModel', () => {
  it('builds calls, roots and sealed cells', () => {
    const m = tinyModel([{ name: 'a', root: true, calls: ['b'] }, { name: 'b', sealed: 'pkg' }])
    expect(m.roots.map((c) => c.name)).toEqual(['a'])
    expect(m.byName.get('a')!.callees).toEqual([m.byName.get('b')!.id])
    expect(m.byName.get('b')!.packageKey).toBe('pkg@1')
  })
})
```

- [ ] **Step 4: Append to `src/test-setup.ts`:**

```ts

// jsdom has no canvas. Return null so components skip drawing quietly instead of logging "not implemented".
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
```

- [ ] **Step 5: In `package.json` `"scripts"`, add this entry after `"sample"`. Add a comma after the `"sample"` line.**

```json
    "sample:big": "node scripts/synthetic.mjs public/samples/synthetic-3000.graph.json 3000"
```

- [ ] **Step 6: Append to `.gitignore`:**

```
public/samples/synthetic-*.json
```

- [ ] **Step 7: Run `npx vitest run src/test/synthetic.test.ts`, then `npm run sample:big`.** Expected: 2 tests pass, and the script prints `wrote public/samples/synthetic-3000.graph.json (3000 cells)`. Then run `npm test` and expect all tests to pass.

- [ ] **Step 8: Commit**

```bash
git add scripts/synthetic.mjs src/test/tiny.ts src/test/synthetic.test.ts src/test-setup.ts package.json .gitignore
git commit -m "test: synthetic 3000-cell graph generator, tiny model helper, canvas stub"
```

---

### Task 3: Territories

**Files:**
- Create: `src/lib/map/territories.ts`
- Test: `src/lib/map/territories.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/map/territories.test.ts`:**

```ts
import { describe, expect, it } from 'vitest'
import { buildTerritories, callDepths, prefixOf } from './territories'
import { cellByName, fixtureModel } from '../../test/fixture'
import { tinyModel } from '../../test/tiny'

describe('buildTerritories on the bhttpd fixture', () => {
  const m = fixtureModel()
  const tm = buildTerritories(m)
  it('splits unprefixed cells by root reach and groups sealed cells by package', () => {
    expect(tm.territories.map((t) => [t.label, t.kind, t.cells.length])).toEqual([
      ['serve_http', 'root', 6],
      ['serve_https', 'root', 6],
      ['shared', 'shared', 22],
      ['binaric-http@2', 'package', 4],
      ['binaric-primitives-pure@1', 'package', 8],
    ])
  })
  it('puts every cell in exactly one territory', () => {
    const all = tm.territories.flatMap((t) => t.cells)
    expect(all).toHaveLength(46)
    expect(new Set(all).size).toBe(46)
    for (const t of tm.territories) for (const id of t.cells) expect(tm.territoryOf.get(id)).toBe(t.key)
  })
  it('starts each root territory with the root in row 0', () => {
    const t = tm.byKey.get(`root:${cellByName('serve_http').id}`)!
    expect(t.rows[0]).toEqual([cellByName('serve_http').id])
  })
  it('sorts rows by name', () => {
    for (const t of tm.territories)
      for (const row of t.rows) {
        const names = row.map((id) => m.byId.get(id)!.name)
        expect(names).toEqual([...names].sort())
      }
  })
  it('gives BFS depths: roots 0, every callee at most one deeper than its caller', () => {
    expect(tm.depth.get(cellByName('serve_http').id)).toBe(0)
    for (const c of m.cells) for (const t of c.callees) expect(tm.depth.get(t)!).toBeLessThanOrEqual(tm.depth.get(c.id)! + 1)
  })
  it('aggregates calls between territories into conduits', () => {
    let crossing = 0
    for (const c of m.cells) for (const t of c.callees) if (tm.territoryOf.get(c.id) !== tm.territoryOf.get(t)) crossing++
    expect(tm.conduits.reduce((s, c) => s + c.count, 0)).toBe(crossing)
    for (const c of tm.conduits) {
      expect(c.from).not.toBe(c.to)
      expect(c.sealed).toBe(tm.byKey.get(c.to)!.kind === 'package')
    }
  })
  it('builds the runtime dock from bedrock families', () => {
    expect(tm.dock).toHaveLength(10)
    const fs = tm.dock.find((d) => d.label === 'fs')!
    expect(fs.family).toBe('binaric.fs')
    expect(fs.count).toBeGreaterThan(0)
    expect(fs.cells.length).toBeGreaterThan(0)
  })
})

describe('territory rules on edge cases', () => {
  it('prefixOf uses the first segment and ignores a leading slash', () => {
    const m = tinyModel([{ name: 'a/b/c' }, { name: '/abs' }, { name: 'plain' }, { name: null }])
    expect(m.cells.map(prefixOf)).toEqual(['a', null, null, null])
  })
  it('without roots everything unprefixed is unreached', () => {
    const tm = buildTerritories(tinyModel([{ name: 'x', calls: ['y'] }, { name: 'y' }, { name: 'p/z' }]))
    expect(tm.territories.map((t) => [t.key, t.cells.length])).toEqual([['pfx:p', 1], ['unreached', 2]])
  })
  it('a prefixed root stays in its own territory; sealed beats everything', () => {
    const m = tinyModel([
      { name: 'tls/main', root: true, calls: ['tls/helper', 'lib/x'] },
      { name: 'tls/helper' },
      { name: 'lib/x', sealed: 'lib' },
    ])
    const tm = buildTerritories(m)
    expect(tm.territories.map((t) => t.key)).toEqual([`root:${m.byName.get('tls/main')!.id}`, 'pfx:tls', 'pkg:lib@1'])
    expect(tm.conduits.map((c) => [c.count, c.sealed])).toEqual([[1, false], [1, true]])
  })
  it('a sealed cell without origin goes to pkg:?', () => {
    const tm = buildTerritories(tinyModel([{ name: 'q', sealed: '' }]))
    expect(tm.territories.map((t) => [t.key, t.label])).toEqual([['pkg:?', 'sealed · unknown package']])
  })
  it('depth covers cycles that no root reaches', () => {
    const m = tinyModel([{ name: 'a', calls: ['b'] }, { name: 'b', calls: ['a'] }])
    const d = callDepths(m)
    expect([d.get(m.cells[0].id), d.get(m.cells[1].id)]).toEqual([0, 1])
  })
  it('compresses depths so a deep package starts at row 0', () => {
    const m = tinyModel([
      { name: 'r', root: true, calls: ['m'] },
      { name: 'm', calls: ['p/one'] },
      { name: 'p/one', sealed: 'pk', calls: ['p/two'] },
      { name: 'p/two', sealed: 'pk' },
    ])
    const t = buildTerritories(m).byKey.get('pkg:pk@1')!
    expect(t.rows.map((r) => r.map((id) => m.byId.get(id)!.name))).toEqual([['p/one'], ['p/two']])
  })
})
```

- [ ] **Step 2: Run `npx vitest run src/lib/map/territories.test.ts`.** Expected: FAIL, because the module `./territories` is not found.

- [ ] **Step 3: Create `src/lib/map/territories.ts`:**

```ts
import type { Cell, GraphModel } from '../graph/model'

export type TerritoryKind = 'root' | 'shared' | 'prefix' | 'package' | 'unreached'

export interface Territory {
  key: string
  kind: TerritoryKind
  label: string
  cells: string[]   // cell ids in row-major order
  rows: string[][]  // cell ids by compressed depth; each row sorted by name, then id
}
export interface Conduit { key: string; from: string; to: string; count: number; sealed: boolean }
export interface DockFamily { family: string; label: string; count: number; cells: string[] }
export interface TerritoryMap {
  territories: Territory[]
  byKey: Map<string, Territory>
  territoryOf: Map<string, string> // cell id → territory key
  depth: Map<string, number>
  conduits: Conduit[]
  dock: DockFamily[]
}

const KIND_ORDER: Record<TerritoryKind, number> = { root: 0, shared: 1, prefix: 2, package: 3, unreached: 4 }
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** First name segment before '/', or null. Unnamed cells and a leading '/' have no prefix. */
export function prefixOf(c: Cell): string | null {
  if (c.raw.name === null) return null
  const i = c.name.indexOf('/')
  return i > 0 ? c.name.slice(0, i) : null
}

/** Shortest call distance from a root; then from caller-less cells; then from any leftover (cycles). */
export function callDepths(model: GraphModel): Map<string, number> {
  const depth = new Map<string, number>()
  const bfs = (seeds: Cell[]) => {
    const queue: Cell[] = []
    for (const s of seeds) {
      if (depth.has(s.id)) continue
      depth.set(s.id, 0)
      queue.push(s)
    }
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i]
      const d = depth.get(c.id)!
      for (const t of c.callees) {
        if (depth.has(t)) continue
        depth.set(t, d + 1)
        queue.push(model.byId.get(t)!)
      }
    }
  }
  bfs(model.roots)
  bfs(model.cells.filter((c) => !depth.has(c.id) && c.callers.length === 0))
  for (const c of model.cells) if (!depth.has(c.id)) bfs([c])
  return depth
}

/** For each reached cell: the first root that reaches it, and whether more than one does. */
function rootReach(model: GraphModel): Map<string, { root: string; many: boolean }> {
  const reach = new Map<string, { root: string; many: boolean }>()
  for (const r of model.roots) {
    const seen = new Set<string>([r.id])
    const stack: Cell[] = [r]
    while (stack.length) {
      const c = stack.pop()!
      for (const t of c.callees) {
        if (seen.has(t)) continue
        seen.add(t)
        stack.push(model.byId.get(t)!)
      }
    }
    for (const id of seen) {
      const prev = reach.get(id)
      if (!prev) reach.set(id, { root: r.id, many: false })
      else if (prev.root !== r.id) prev.many = true
    }
  }
  return reach
}

interface Slot { key: string; kind: TerritoryKind; label: string }

function slotFor(model: GraphModel, c: Cell, reach: Map<string, { root: string; many: boolean }>): Slot {
  if (c.tier === 'sealed') {
    const pk = c.packageKey
    return { key: `pkg:${pk ?? '?'}`, kind: 'package', label: pk ?? 'sealed · unknown package' }
  }
  if (c.isRoot) return { key: `root:${c.id}`, kind: 'root', label: c.name }
  const p = prefixOf(c)
  if (p) return { key: `pfx:${p}`, kind: 'prefix', label: `${p}/` }
  const r = reach.get(c.id)
  if (!r) return { key: 'unreached', kind: 'unreached', label: 'unreached' }
  if (r.many) return { key: 'shared', kind: 'shared', label: 'shared' }
  return { key: `root:${r.root}`, kind: 'root', label: model.byId.get(r.root)!.name }
}

export function buildTerritories(model: GraphModel): TerritoryMap {
  const depth = callDepths(model)
  const reach = rootReach(model)

  const slots = new Map<string, Slot & { members: Cell[] }>()
  const territoryOf = new Map<string, string>()
  for (const c of model.cells) {
    const s = slotFor(model, c, reach)
    const entry = slots.get(s.key) ?? { ...s, members: [] }
    entry.members.push(c)
    slots.set(s.key, entry)
    territoryOf.set(c.id, s.key)
  }

  const territories: Territory[] = [...slots.values()]
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || cmp(a.label, b.label) || cmp(a.key, b.key))
    .map((s) => {
      const byDepth = new Map<number, Cell[]>()
      for (const c of s.members) {
        const d = depth.get(c.id)!
        const list = byDepth.get(d) ?? []
        list.push(c)
        byDepth.set(d, list)
      }
      const rows = [...byDepth.keys()]
        .sort((a, b) => a - b)
        .map((d) => byDepth.get(d)!.sort((a, b) => cmp(a.name, b.name) || cmp(a.id, b.id)).map((c) => c.id))
      return { key: s.key, kind: s.kind, label: s.label, rows, cells: rows.flat() }
    })
  const byKey = new Map(territories.map((t) => [t.key, t]))

  const counts = new Map<string, number>()
  for (const c of model.cells) {
    const a = territoryOf.get(c.id)!
    for (const t of c.callees) {
      const b = territoryOf.get(t)!
      if (a === b) continue
      const k = `${a}>${b}`
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
  }
  const conduits: Conduit[] = [...counts.entries()]
    .sort(([a], [b]) => cmp(a, b))
    .map(([key, count]) => {
      const i = key.indexOf('>')
      const to = key.slice(i + 1)
      return { key, from: key.slice(0, i), to, count, sealed: byKey.get(to)!.kind === 'package' }
    })

  const dock: DockFamily[] = [...model.bedrockFamilies.entries()].map(([family, refs]) => ({
    family,
    label: family.replace(/^binaric\./, ''),
    count: refs.reduce((s, r) => s + r.count, 0),
    cells: model.cells.filter((c) => c.bedrock.some((r) => r.family === family)).map((c) => c.id),
  }))

  return { territories, byKey, territoryOf, depth, conduits, dock }
}
```

- [ ] **Step 4: Run `npx vitest run src/lib/map/territories.test.ts`.** Expected: PASS, 13 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/map/territories.ts src/lib/map/territories.test.ts
git commit -m "feat(map): territories by package, root, prefix and root reach; depth rows, conduits, runtime dock"
```

---

### Task 4: Packing territories into world coordinates

**Files:**
- Create: `src/lib/map/pack.ts`
- Test: `src/lib/map/pack.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/map/pack.test.ts`:**

```ts
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS module without types
import { synthetic } from '../../../scripts/synthetic.mjs'
import { buildModel } from '../graph/model'
import { parseGraph } from '../graph/load'
import { buildTerritories } from './territories'
import { GAP, packTerritories, territoryColumns } from './pack'
import { fixtureModel } from '../../test/fixture'
import { tinyModel } from '../../test/tiny'

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('packTerritories', () => {
  const layout = packTerritories(buildTerritories(fixtureModel()))
  it('places every cell inside its territory', () => {
    expect(layout.cells).toHaveLength(46)
    for (const c of layout.cells) {
      const t = layout.territoryByKey.get(c.territory)!
      expect(c.x).toBeGreaterThan(t.x)
      expect(c.x).toBeLessThan(t.x + t.w)
      expect(c.y).toBeGreaterThan(t.y)
      expect(c.y).toBeLessThan(t.y + t.h)
    }
  })
  it('keeps territories apart by at least the gap', () => {
    const grown = layout.territories.map((t) => ({ x: t.x, y: t.y, w: t.w + GAP - 1, h: t.h + GAP - 1 }))
    for (let i = 0; i < grown.length; i++) for (let j = i + 1; j < grown.length; j++) expect(overlaps(grown[i], grown[j])).toBe(false)
  })
  it('never puts two cells on the same spot', () => {
    expect(new Set(layout.cells.map((c) => `${c.x},${c.y}`)).size).toBe(46)
  })
  it('is deterministic and fits in width × height', () => {
    const again = packTerritories(buildTerritories(fixtureModel()))
    expect(JSON.stringify(again.territories)).toBe(JSON.stringify(layout.territories))
    for (const t of layout.territories) {
      expect(t.x + t.w).toBeLessThanOrEqual(layout.width)
      expect(t.y + t.h).toBeLessThanOrEqual(layout.height)
    }
  })
  it('routes conduits between territory centers with a label point', () => {
    expect(layout.conduits.length).toBeGreaterThan(0)
    for (const c of layout.conduits) {
      const a = layout.territoryByKey.get(c.from)!
      const b = layout.territoryByKey.get(c.to)!
      expect(c.points[0]).toEqual([a.x + a.w / 2, a.y + a.h / 2])
      expect(c.points[c.points.length - 1]).toEqual([b.x + b.w / 2, b.y + b.h / 2])
      expect(c.label).toHaveLength(2)
    }
  })
  it('handles an empty bundle', () => {
    const empty = packTerritories(buildTerritories(tinyModel([])))
    expect([empty.width, empty.height, empty.cells.length]).toEqual([0, 0, 0])
  })
  it('column count grows with size and stays within bounds', () => {
    expect(territoryColumns(1)).toBe(3)
    expect(territoryColumns(50)).toBe(10)
    expect(territoryColumns(3000)).toBe(78)
    expect(territoryColumns(10 ** 6)).toBe(200)
  })
})

describe('scale', () => {
  it('lays out 3,000 cells quickly and landscape', () => {
    const m = buildModel(parseGraph(JSON.stringify(synthetic())))
    const t0 = performance.now()
    const layout = packTerritories(buildTerritories(m))
    const ms = performance.now() - t0
    expect(layout.cells).toHaveLength(3000)
    expect(layout.width).toBeGreaterThan(layout.height * 0.8)
    expect(ms).toBeLessThan(250)
  })
})
```

- [ ] **Step 2: Run `npx vitest run src/lib/map/pack.test.ts`.** Expected: FAIL, because the module `./pack` is not found.

- [ ] **Step 3: Create `src/lib/map/pack.ts`:**

```ts
import type { Territory, TerritoryKind, TerritoryMap } from './territories'

/** World units. At zoom 1 one pitch fits a labeled hex. */
export const PITCH_X = 132
export const PITCH_Y = 72
export const HEAD = 40       // territory header (label, count)
export const PAD = 24        // inner padding
export const DEPTH_GAP = 16  // extra space between depth groups
export const GAP = 64        // space between territories
export const NOTCH = 12      // cut corner size

export interface PlacedCell { id: string; territory: string; x: number; y: number }
export interface PlacedTerritory {
  key: string
  kind: TerritoryKind
  label: string
  count: number
  x: number
  y: number
  w: number
  h: number
}
export interface PlacedConduit {
  key: string
  from: string
  to: string
  count: number
  sealed: boolean
  points: [number, number][]
  label: [number, number]
}
export interface MapLayout {
  width: number
  height: number
  cells: PlacedCell[]
  cellById: Map<string, PlacedCell>
  territories: PlacedTerritory[]
  territoryByKey: Map<string, PlacedTerritory>
  conduits: PlacedConduit[]
}

export function territoryColumns(n: number): number {
  return Math.min(200, Math.max(3, Math.ceil(Math.sqrt(2 * n))))
}

function measure(t: Territory) {
  const longest = t.rows.reduce((m, r) => Math.max(m, r.length), 0)
  const cols = Math.max(3, Math.min(territoryColumns(t.cells.length), longest))
  let lines = 0
  for (const row of t.rows) lines += Math.max(1, Math.ceil(row.length / cols))
  return {
    cols,
    w: PAD * 2 + cols * PITCH_X,
    h: HEAD + PAD + lines * PITCH_Y + Math.max(0, t.rows.length - 1) * DEPTH_GAP,
  }
}

/** Shelf-pack territories in order; cells sit in centered lines, one depth group after another. */
export function packTerritories(tm: TerritoryMap): MapLayout {
  const ms = tm.territories.map((t) => ({ t, ...measure(t) }))
  const area = ms.reduce((s, m) => s + (m.w + GAP) * (m.h + GAP), 0)
  const widest = ms.reduce((s, m) => Math.max(s, m.w), 0)
  const shelfW = Math.max(widest, Math.sqrt(area * 1.6))

  const territories: PlacedTerritory[] = []
  const cells: PlacedCell[] = []
  let x = 0
  let y = 0
  let shelfH = 0
  let width = 0
  for (const m of ms) {
    if (x > 0 && x + m.w > shelfW) {
      x = 0
      y += shelfH + GAP
      shelfH = 0
    }
    territories.push({ key: m.t.key, kind: m.t.kind, label: m.t.label, count: m.t.cells.length, x, y, w: m.w, h: m.h })
    let line = 0
    m.t.rows.forEach((row, ri) => {
      row.forEach((id, i) => {
        const ln = Math.floor(i / m.cols)
        const inLine = Math.min(m.cols, row.length - ln * m.cols)
        const offset = ((m.cols - inLine) * PITCH_X) / 2
        cells.push({
          id,
          territory: m.t.key,
          x: x + PAD + offset + (i % m.cols) * PITCH_X + PITCH_X / 2,
          y: y + HEAD + ri * DEPTH_GAP + (line + ln) * PITCH_Y + PITCH_Y / 2,
        })
      })
      line += Math.max(1, Math.ceil(row.length / m.cols))
    })
    x += m.w + GAP
    shelfH = Math.max(shelfH, m.h)
    width = Math.max(width, x - GAP)
  }
  const height = ms.length ? y + shelfH : 0
  const territoryByKey = new Map(territories.map((t) => [t.key, t]))

  const conduits: PlacedConduit[] = tm.conduits.map((c) => {
    const a = territoryByKey.get(c.from)!
    const b = territoryByKey.get(c.to)!
    const ax = a.x + a.w / 2
    const ay = a.y + a.h / 2
    const bx = b.x + b.w / 2
    const by = b.y + b.h / 2
    const mx = (ax + bx) / 2
    const points: [number, number][] = ay === by ? [[ax, ay], [bx, by]] : [[ax, ay], [mx, ay], [mx, by], [bx, by]]
    return { ...c, points, label: [mx, (ay + by) / 2] }
  })

  return {
    width: ms.length ? width : 0,
    height,
    cells,
    cellById: new Map(cells.map((c) => [c.id, c])),
    territories,
    territoryByKey,
    conduits,
  }
}
```

- [ ] **Step 4: Run `npx vitest run src/lib/map/pack.test.ts`.** Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/map/pack.ts src/lib/map/pack.test.ts
git commit -m "feat(map): shelf-pack territories and cells into world coordinates, conduit routes"
```

---

### Task 5: Camera, level of detail, hit-testing

**Files:**
- Create: `src/lib/map/camera.ts`, `src/lib/map/lod.ts`, `src/lib/map/hit.ts`
- Test: `src/lib/map/camera.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/map/camera.test.ts`:**

```ts
import { describe, expect, it } from 'vitest'
import { centerOn, fitAll, fitRect, focusCamera, K_MAX, K_MIN, lerpCamera, panBy, toScreen, toWorld, viewRect, zoomAt } from './camera'
import { detailFor, visibleCells } from './lod'
import { hitTest } from './hit'
import { buildTerritories } from './territories'
import { packTerritories, PITCH_X } from './pack'
import { cellByName, fixtureModel } from '../../test/fixture'

const layout = packTerritories(buildTerritories(fixtureModel()))

describe('camera', () => {
  it('maps world to screen and back', () => {
    const c = { tx: 10, ty: -20, k: 0.5 }
    expect(toScreen(c, 100, 200)).toEqual([60, 80])
    expect(toWorld(c, 60, 80)).toEqual([100, 200])
  })
  it('zoomAt keeps the point under the cursor fixed and clamps k', () => {
    const c = { tx: 0, ty: 0, k: 1 }
    const z = zoomAt(c, 300, 200, 2)
    expect(toWorld(z, 300, 200)).toEqual(toWorld(c, 300, 200))
    expect(zoomAt(c, 0, 0, 1000).k).toBe(K_MAX)
    expect(zoomAt(c, 0, 0, 0.00001).k).toBe(K_MIN)
  })
  it('fitRect centers the rect inside the margin', () => {
    const c = fitRect({ x: 0, y: 0, w: 1000, h: 500 }, 600, 400, 50)
    expect(c.k).toBe(0.5)
    expect(toScreen(c, 500, 250)).toEqual([300, 200])
  })
  it('viewRect, panBy and lerp are consistent', () => {
    const c = centerOn(0, 0, 2, 400, 200)
    expect(viewRect(c, 400, 200)).toEqual({ x: -100, y: -50, w: 200, h: 100 })
    expect(panBy(c, 5, -5)).toEqual({ tx: c.tx + 5, ty: c.ty - 5, k: 2 })
    const a = { tx: 0, ty: 0, k: 1 }
    const b = { tx: 100, ty: 50, k: 2 }
    expect(lerpCamera(a, b, 0)).toEqual(a)
    expect(lerpCamera(a, b, 1)).toEqual(b)
  })
  it('focusCamera shows the cell at the cells level, within its territory', () => {
    const id = cellByName('plain_stream_file').id
    const c = focusCamera(layout, id, 1000, 700)!
    expect(c.k).toBeGreaterThanOrEqual(0.6)
    expect(c.k).toBeLessThanOrEqual(1.2)
    const p = layout.cellById.get(id)!
    const [sx, sy] = toScreen(c, p.x, p.y)
    expect(sx).toBeGreaterThanOrEqual(0)
    expect(sx).toBeLessThanOrEqual(1000)
    expect(sy).toBeGreaterThanOrEqual(0)
    expect(sy).toBeLessThanOrEqual(700)
    expect(focusCamera(layout, 'nope', 1000, 700)).toBeNull()
  })
  it('fitAll shows the whole bundle', () => {
    const c = fitAll(layout, 1000, 700)
    const v = viewRect(c, 1000, 700)
    expect(v.x).toBeLessThanOrEqual(0)
    expect(v.y).toBeLessThanOrEqual(0)
    expect(v.x + v.w).toBeGreaterThanOrEqual(layout.width)
    expect(v.y + v.h).toBeGreaterThanOrEqual(layout.height)
  })
})

describe('level of detail', () => {
  it('switches on the on-screen cell pitch', () => {
    expect(detailFor(13.9 / PITCH_X)).toBe('territories')
    expect(detailFor(14.1 / PITCH_X)).toBe('density')
    expect(detailFor(79.9 / PITCH_X)).toBe('density')
    expect(detailFor(80.1 / PITCH_X)).toBe('cells')
  })
  it('culls cells to the view rect plus a margin', () => {
    expect(visibleCells(layout, { x: -1e6, y: -1e6, w: 2e6, h: 2e6 })).toHaveLength(46)
    expect(visibleCells(layout, { x: -1e6, y: -1e6, w: 10, h: 10 })).toHaveLength(0)
  })
})

describe('hitTest', () => {
  it('finds cells (except at territory level), then territories, then nothing', () => {
    const p = layout.cellById.get(cellByName('pad2').id)!
    expect(hitTest(layout, p.x + 5, p.y - 5, 'cells')).toEqual({ kind: 'cell', id: p.id })
    expect(hitTest(layout, p.x, p.y, 'territories')).toEqual({ kind: 'territory', key: p.territory })
    const t = layout.territories[0]
    expect(hitTest(layout, t.x + 3, t.y + 3, 'cells')).toEqual({ kind: 'territory', key: t.key })
    expect(hitTest(layout, -500, -500, 'cells')).toBeNull()
  })
})
```

- [ ] **Step 2: Run `npx vitest run src/lib/map/camera.test.ts`.** Expected: FAIL, because the modules are not found.

- [ ] **Step 3: Create `src/lib/map/camera.ts`:**

```ts
import type { MapLayout } from './pack'

/** screen = world × k + t */
export interface Camera { tx: number; ty: number; k: number }
export interface Rect { x: number; y: number; w: number; h: number }

export const K_MIN = 0.02
export const K_MAX = 2
const FOCUS_K_MIN = 0.62 // just above the cells threshold (80px / 132)
const FOCUS_K_MAX = 1.2

const clampK = (k: number) => Math.min(K_MAX, Math.max(K_MIN, k))

export function toScreen(c: Camera, wx: number, wy: number): [number, number] {
  return [wx * c.k + c.tx, wy * c.k + c.ty]
}
export function toWorld(c: Camera, sx: number, sy: number): [number, number] {
  return [(sx - c.tx) / c.k, (sy - c.ty) / c.k]
}
export function viewRect(c: Camera, vw: number, vh: number): Rect {
  return { x: -c.tx / c.k, y: -c.ty / c.k, w: vw / c.k, h: vh / c.k }
}
export function centerOn(wx: number, wy: number, k: number, vw: number, vh: number): Camera {
  return { k, tx: vw / 2 - wx * k, ty: vh / 2 - wy * k }
}
export function fitRect(r: Rect, vw: number, vh: number, margin = 40): Camera {
  const k = clampK(Math.min((vw - 2 * margin) / Math.max(r.w, 1), (vh - 2 * margin) / Math.max(r.h, 1)))
  return centerOn(r.x + r.w / 2, r.y + r.h / 2, k, vw, vh)
}
export function fitAll(layout: MapLayout, vw: number, vh: number): Camera {
  return fitRect({ x: 0, y: 0, w: layout.width, h: layout.height }, vw, vh)
}
export function zoomAt(c: Camera, sx: number, sy: number, factor: number): Camera {
  const k = clampK(c.k * factor)
  const [wx, wy] = toWorld(c, sx, sy)
  return { k, tx: sx - wx * k, ty: sy - wy * k }
}
export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { tx: c.tx + dx, ty: c.ty + dy, k: c.k }
}
export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  return { tx: a.tx + (b.tx - a.tx) * t, ty: a.ty + (b.ty - a.ty) * t, k: a.k + (b.k - a.k) * t }
}
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3
}

/** Fit the cell's territory, with k clamped to the cells level; center on the cell if the clamp zoomed in. */
export function focusCamera(layout: MapLayout, cellId: string, vw: number, vh: number): Camera | null {
  const cell = layout.cellById.get(cellId)
  if (!cell) return null
  const t = layout.territoryByKey.get(cell.territory)!
  const fit = fitRect(t, vw, vh)
  const k = Math.min(FOCUS_K_MAX, Math.max(FOCUS_K_MIN, fit.k))
  return k > fit.k ? centerOn(cell.x, cell.y, k, vw, vh) : centerOn(t.x + t.w / 2, t.y + t.h / 2, k, vw, vh)
}
```

- [ ] **Step 4: Create `src/lib/map/lod.ts`:**

```ts
import type { Rect } from './camera'
import { PITCH_X, type MapLayout, type PlacedCell } from './pack'

export type Detail = 'territories' | 'density' | 'cells'

export const DENSITY_PX = 14  // on-screen cell pitch where dots appear
export const CELLS_PX = 80    // on-screen cell pitch where labeled cells appear
export const OVERLAY_MAX = 100 // MASTER.md §5: SVG below ~100 visible cells, canvas above

export function detailFor(k: number): Detail {
  const pitch = PITCH_X * k
  return pitch < DENSITY_PX ? 'territories' : pitch < CELLS_PX ? 'density' : 'cells'
}

export function visibleCells(layout: MapLayout, view: Rect, margin = PITCH_X / 2): PlacedCell[] {
  const x0 = view.x - margin
  const y0 = view.y - margin
  const x1 = view.x + view.w + margin
  const y1 = view.y + view.h + margin
  return layout.cells.filter((c) => c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1)
}
```

- [ ] **Step 5: Create `src/lib/map/hit.ts`:**

```ts
import type { Detail } from './lod'
import { PITCH_X, PITCH_Y, type MapLayout } from './pack'

export type Hit = { kind: 'cell'; id: string } | { kind: 'territory'; key: string } | null

/** Cells win over their territory, except at the territories level where cells are not drawn. */
export function hitTest(layout: MapLayout, wx: number, wy: number, detail: Detail): Hit {
  if (detail !== 'territories') {
    const rx = PITCH_X * 0.4
    const ry = PITCH_Y * 0.45
    let best: string | null = null
    let bestD = Infinity
    for (const c of layout.cells) {
      const dx = Math.abs(c.x - wx)
      const dy = Math.abs(c.y - wy)
      if (dx > rx || dy > ry) continue
      if (dx + dy < bestD) {
        bestD = dx + dy
        best = c.id
      }
    }
    if (best) return { kind: 'cell', id: best }
  }
  for (const t of layout.territories) {
    if (wx >= t.x && wx <= t.x + t.w && wy >= t.y && wy <= t.y + t.h) return { kind: 'territory', key: t.key }
  }
  return null
}
```

- [ ] **Step 6: Run `npx vitest run src/lib/map/camera.test.ts`.** Expected: PASS, 9 tests.

- [ ] **Step 7: Commit**

```bash
git add src/lib/map/camera.ts src/lib/map/lod.ts src/lib/map/hit.ts src/lib/map/camera.test.ts
git commit -m "feat(map): camera maths, focus/fit cameras, level of detail, hit-testing"
```

---

### Task 6: Canvas drawing

**Files:**
- Create: `src/lib/map/draw.ts`
- Test: `src/lib/map/draw.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/map/draw.test.ts`:**

```ts
import { describe, expect, it } from 'vitest'
import { drawMap, FALLBACK_COLORS, type DrawState } from './draw'
import { buildTerritories } from './territories'
import { packTerritories } from './pack'
import { fitAll, focusCamera } from './camera'
import { detailFor } from './lod'
import { cellByName, fixtureModel } from '../../test/fixture'

/** Records every method call; property writes are kept so reads see them. */
function recorder() {
  const calls: { name: string; args: unknown[] }[] = []
  const props: Record<string, unknown> = {}
  const ctx = new Proxy(props, {
    get(t, p: string) {
      if (p in t) return t[p]
      if (p === 'measureText') return (s: string) => ({ width: s.length * 6 })
      return (...args: unknown[]) => {
        calls.push({ name: p, args })
      }
    },
    set(t, p: string, v) {
      t[p] = v
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

const m = fixtureModel()
const tm = buildTerritories(m)
const layout = packTerritories(tm)
const texts = (calls: { name: string; args: unknown[] }[]) => calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]))

function state(cam: DrawState['cam'], extra: Partial<DrawState> = {}): DrawState {
  return {
    cam, vw: 1000, vh: 700, detail: detailFor(cam.k), focusId: null, hoverId: null,
    hoverTerritory: null, cursorTerritory: null, highlight: null, overlay: false, ...extra,
  }
}

describe('drawMap', () => {
  it('draws territory labels and counts when zoomed out', () => {
    const { ctx, calls } = recorder()
    drawMap(ctx, layout, m, state(fitAll(layout, 1000, 700)), FALLBACK_COLORS)
    const t = texts(calls)
    expect(t).toContain('serve_http')
    expect(t).toContain('shared')
    expect(t).toContain('22')
  })
  it('draws cell names at the cells level unless the SVG overlay does', () => {
    const cam = focusCamera(layout, cellByName('plain_stream_file').id, 1000, 700)!
    const a = recorder()
    drawMap(a.ctx, layout, m, state(cam), FALLBACK_COLORS)
    // Names are truncated to the on-screen pitch, so match the start.
    expect(texts(a.calls).some((t) => t.startsWith('plain_st'))).toBe(true)
    const b = recorder()
    drawMap(b.ctx, layout, m, state(cam, { overlay: true }), FALLBACK_COLORS)
    expect(texts(b.calls).some((t) => t.startsWith('plain_st'))).toBe(false)
  })
  it('survives hover, highlight and a territory cursor', () => {
    const id = cellByName('parse_request').id
    const cam = focusCamera(layout, id, 1000, 700)!
    const { ctx } = recorder()
    expect(() =>
      drawMap(ctx, layout, m, state(cam, { hoverId: id, focusId: id, highlight: new Set([id]), cursorTerritory: tm.territories[0].key }), FALLBACK_COLORS),
    ).not.toThrow()
  })
})
```

- [ ] **Step 2: Run `npx vitest run src/lib/map/draw.test.ts`.** Expected: FAIL, because the module `./draw` is not found.

- [ ] **Step 3: Create `src/lib/map/draw.ts`:**

```ts
import type { GraphModel } from '../graph/model'
import { viewRect, type Camera, type Rect } from './camera'
import type { Detail } from './lod'
import { NOTCH, PITCH_X, type MapLayout, type PlacedTerritory } from './pack'

/** Colors come from the sealed --tp-* tokens at draw time; the fallbacks are Astrogation's values. */
export interface MapColors {
  bg: string; panel: string; wall: string; text: string; text2: string; muted: string; decor: string
  cell: string; distant: string; focus: string; call: string; sealed: string; sealedPlate: string
  font: string; sealDash: number[]
}

export const FALLBACK_COLORS: MapColors = {
  bg: '#05090E', panel: '#060B11', wall: '#1B3242', text: '#CFE3EE', text2: '#9FB7C6', muted: '#7891A3',
  decor: '#5B768A', cell: '#3BE0FF', distant: '#2A4A60', focus: '#3BE0FF', call: '#FFB547', sealed: '#FF8A95',
  sealedPlate: '#14181D', font: 'monospace', sealDash: [4, 4],
}

export function readColors(el: Element): MapColors {
  const s = getComputedStyle(el)
  const v = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback
  const f = FALLBACK_COLORS
  const dash = v('--tp-edge-seal-dash', '4 4').split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n))
  return {
    bg: v('--tp-stage-bg', f.bg), panel: v('--tp-panel', f.panel), wall: v('--tp-divider', f.wall),
    text: v('--tp-text', f.text), text2: v('--tp-text-2', f.text2), muted: v('--tp-text-muted', f.muted),
    decor: v('--tp-decor', f.decor), cell: v('--tp-cell', f.cell), distant: v('--tp-cell-distant', f.distant),
    focus: v('--tp-focus', f.focus), call: v('--tp-call', f.call), sealed: v('--tp-sealed', f.sealed),
    sealedPlate: v('--tp-sealed-plate-0', f.sealedPlate), font: v('--tp-font-mono', f.font),
    sealDash: dash.length ? dash : f.sealDash,
  }
}

export interface DrawState {
  cam: Camera
  vw: number
  vh: number
  detail: Detail
  focusId: string | null
  hoverId: string | null
  hoverTerritory: string | null
  cursorTerritory: string | null
  highlight: Set<string> | null // emphasized cells; everything else is dimmed
  overlay: boolean              // the SVG overlay draws the cell glyphs
}

const HEX = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6)
const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const ellipsis = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s)

function wallPath(ctx: CanvasRenderingContext2D, t: PlacedTerritory) {
  ctx.beginPath()
  ctx.moveTo(t.x + NOTCH, t.y)
  ctx.lineTo(t.x + t.w, t.y)
  ctx.lineTo(t.x + t.w, t.y + t.h - NOTCH)
  ctx.lineTo(t.x + t.w - NOTCH, t.y + t.h)
  ctx.lineTo(t.x, t.y + t.h)
  ctx.lineTo(t.x, t.y + NOTCH)
  ctx.closePath()
}

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  HEX.forEach((a, i) => (i ? ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a))))
  ctx.closePath()
}

function lockGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, px: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x - 4 * px, y - 1 * px, 8 * px, 6 * px)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.3 * px
  ctx.beginPath()
  ctx.arc(x, y - 2.5 * px, 2.5 * px, Math.PI, 0)
  ctx.stroke()
}

/**
 * Paint the whole map for one frame. The caller sets the device-pixel-ratio transform first;
 * everything here is in CSS pixels (screen) or world units under the camera transform.
 */
export function drawMap(ctx: CanvasRenderingContext2D, layout: MapLayout, model: GraphModel, s: DrawState, col: MapColors): void {
  const { cam } = s
  const view = viewRect(cam, s.vw, s.vh)
  const px = 1 / cam.k // one screen pixel in world units
  const dim = (id: string) => (s.highlight && !s.highlight.has(id) ? 0.22 : 1)

  ctx.save()
  ctx.fillStyle = col.bg
  ctx.fillRect(0, 0, s.vw, s.vh)
  ctx.translate(cam.tx, cam.ty)
  ctx.scale(cam.k, cam.k)

  // 1. Conduits (under the walls, so they show only in the gaps).
  ctx.globalAlpha = s.highlight ? 0.3 : 0.85
  for (const c of layout.conduits) {
    ctx.strokeStyle = c.sealed ? col.sealed : col.call
    ctx.lineWidth = Math.min(8, 1 + Math.log2(c.count)) * px
    ctx.setLineDash(c.sealed ? col.sealDash.map((d) => d * px) : [])
    ctx.beginPath()
    c.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  // 2. Territory walls.
  for (const t of layout.territories) {
    if (!intersects(t, view)) continue
    const sealed = t.kind === 'package'
    const cursor = t.key === s.cursorTerritory
    const hot = cursor || t.key === s.hoverTerritory
    wallPath(ctx, t)
    ctx.fillStyle = sealed ? col.sealedPlate : col.panel
    ctx.fill()
    ctx.strokeStyle = cursor ? col.focus : hot ? col.text2 : sealed ? col.sealed : col.wall
    ctx.lineWidth = (hot ? 2 : 1) * px
    ctx.globalAlpha = sealed && !hot ? 0.55 : 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // 3. Calls inside territories, faint (density and cells levels only).
  if (s.detail !== 'territories') {
    ctx.strokeStyle = col.distant
    ctx.lineWidth = px
    ctx.globalAlpha = s.highlight ? 0.15 : 0.5
    ctx.beginPath()
    for (const a of layout.cells) {
      for (const t of model.byId.get(a.id)!.callees) {
        const b = layout.cellById.get(t)!
        if (b.territory !== a.territory) continue
        const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 }
        if (!intersects(box, view)) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
    }
    ctx.stroke()
    ctx.globalAlpha = 1

    // 4. The hovered cell's calls, in full color.
    const hover = s.hoverId ? model.byId.get(s.hoverId) : undefined
    const hp = hover ? layout.cellById.get(hover.id) : undefined
    if (hover && hp) {
      ctx.lineWidth = 1.5 * px
      for (const [ids, color] of [[hover.callees, col.call], [hover.callers, col.text2]] as const) {
        ctx.strokeStyle = color
        ctx.beginPath()
        for (const id of ids) {
          const q = layout.cellById.get(id)!
          ctx.moveTo(hp.x, hp.y)
          ctx.lineTo(q.x, q.y)
        }
        ctx.stroke()
      }
    }
  }

  // 5. Cells: dots at the density level, glyphs and names at the cells level (unless the SVG overlay draws them).
  const pitchPx = PITCH_X * cam.k
  if (s.detail === 'density') {
    const r = Math.min(6, Math.max(1.5, pitchPx * 0.12)) * px
    for (const c of layout.cells) {
      if (c.x < view.x - r || c.x > view.x + view.w + r || c.y < view.y - r || c.y > view.y + view.h + r) continue
      const cell = model.byId.get(c.id)!
      ctx.globalAlpha = dim(c.id)
      ctx.fillStyle = c.id === s.focusId ? col.focus : cell.tier === 'sealed' ? col.sealed : cell.isRoot ? col.cell : col.text2
      ctx.beginPath()
      ctx.arc(c.x, c.y, c.id === s.focusId ? r * 1.8 : r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  } else if (s.detail === 'cells' && !s.overlay) {
    const maxChars = Math.max(4, Math.floor(pitchPx / 7.5))
    ctx.font = `${11 * px}px ${col.font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (const c of layout.cells) {
      if (c.x < view.x - PITCH_X || c.x > view.x + view.w + PITCH_X || c.y < view.y - PITCH_X || c.y > view.y + view.h + PITCH_X) continue
      const cell = model.byId.get(c.id)!
      const focus = c.id === s.focusId
      ctx.globalAlpha = dim(c.id)
      ctx.lineWidth = (focus ? 2 : 1) * px
      if (cell.tier === 'sealed') {
        ctx.fillStyle = col.sealedPlate
        ctx.strokeStyle = focus ? col.focus : col.sealed
        ctx.fillRect(c.x - 26, c.y - 15, 52, 30)
        ctx.strokeRect(c.x - 26, c.y - 15, 52, 30)
        lockGlyph(ctx, c.x, c.y, 1, col.sealed)
      } else {
        hexPath(ctx, c.x, c.y, 18)
        ctx.fillStyle = col.panel
        ctx.fill()
        ctx.strokeStyle = focus ? col.focus : col.cell
        ctx.stroke()
        if (cell.isRoot) {
          ctx.setLineDash([3 * px, 4 * px])
          hexPath(ctx, c.x, c.y, 23)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
      ctx.fillStyle = cell.tier === 'sealed' ? col.sealed : focus ? col.text : col.text2
      ctx.fillText(ellipsis(cell.name, maxChars), c.x, c.y + 22)
    }
    ctx.globalAlpha = 1
  }

  // 6. Territory labels and counts (screen-sized text), then conduit counts on top.
  ctx.textBaseline = 'alphabetic'
  for (const t of layout.territories) {
    if (!intersects(t, view)) continue
    const wPx = t.w * cam.k
    if (wPx < 36) continue
    const sealed = t.kind === 'package'
    const size = wPx > 160 ? 12 : 10
    ctx.font = `${size * px}px ${col.font}`
    ctx.textAlign = 'left'
    const lx = t.x + (sealed ? 26 : 12) * px
    const ly = t.y + 20 * px
    if (sealed) lockGlyph(ctx, t.x + 14 * px, t.y + 15 * px, px, col.sealed)
    ctx.fillStyle = sealed ? col.sealed : t.kind === 'unreached' ? col.muted : col.text
    ctx.fillText(ellipsis(t.label, Math.max(3, Math.floor((wPx - 50) / (size * 0.62)))), lx, ly)
    ctx.font = `${10 * px}px ${col.font}`
    ctx.textAlign = 'right'
    ctx.fillStyle = col.muted
    ctx.fillText(String(t.count), t.x + t.w - 10 * px, t.y + t.h - 8 * px)
  }
  ctx.font = `${10 * px}px ${col.font}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const c of layout.conduits) {
    const [x, y] = c.label
    if (x < view.x || x > view.x + view.w || y < view.y || y > view.y + view.h) continue
    const text = String(c.count)
    const w = ctx.measureText(text).width + 8 * px
    ctx.fillStyle = col.bg
    ctx.fillRect(x - w / 2, y - 7 * px, w, 14 * px)
    ctx.fillStyle = c.sealed ? col.sealed : col.call
    ctx.fillText(text, x, y)
  }

  ctx.restore()
}
```

- [ ] **Step 4: Run `npx vitest run src/lib/map/draw.test.ts`.** Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/map/draw.ts src/lib/map/draw.test.ts
git commit -m "feat(map): canvas renderer with token colors, culling, level-of-detail and highlight dimming"
```

---

### Task 7: Stage mode bar

**Files:**
- Move: `src/lib/ui/Stage.svelte` → `src/lib/ui/Neighborhood.svelte` (content unchanged)
- Create (new content): `src/lib/ui/Stage.svelte`
- Create: `src/lib/ui/map/BundleMap.svelte` (placeholder, replaced in Task 8)
- Modify: `src/App.svelte` (the `m` key)
- Test: `src/lib/ui/Stage.test.ts` (append)

- [ ] **Step 1: Move the neighborhood view without changing it:**

```bash
git mv src/lib/ui/Stage.svelte src/lib/ui/Neighborhood.svelte
```

- [ ] **Step 2: Create a placeholder `src/lib/ui/map/BundleMap.svelte`:**

```svelte
<section class="map" aria-label="Bundle map"></section>
```

- [ ] **Step 3: Create the new `src/lib/ui/Stage.svelte`:**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import Neighborhood from './Neighborhood.svelte'
  import BundleMap from './map/BundleMap.svelte'
</script>

<div class="stage-shell">
  <div class="modes label" role="group" aria-label="Stage mode">
    <button aria-pressed={app.mode === 'hood'} onclick={() => app.setMode('hood')}>Neighborhood</button>
    <button aria-pressed={app.mode === 'map'} onclick={() => app.setMode('map')} title="Bundle map (m)">Bundle map</button>
  </div>
  <div class="body">
    {#if app.mode === 'map'}
      <BundleMap />
    {:else}
      <Neighborhood />
    {/if}
  </div>
</div>

<style>
  .stage-shell { display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; min-height: 0; background: var(--tp-stage-bg); }
  .modes { display: flex; gap: var(--tp-space-2); padding: var(--tp-space-2) var(--tp-space-5); border-bottom: var(--tp-line) solid var(--tp-divider); }
  .modes button {
    padding: 3px 10px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius-sm);
    color: var(--tp-text-muted); letter-spacing: inherit; text-transform: inherit; font: inherit;
  }
  .modes button:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .modes button[aria-pressed='true'] { background: var(--tp-focus); border-color: var(--tp-focus); color: var(--tp-on-focus); }
  .body { display: grid; min-width: 0; min-height: 0; }
</style>
```

- [ ] **Step 4: In `src/App.svelte`, in `function onKey`, add an `m` branch after the `']'` branch.** Replace:

```ts
    else if (e.key === ']') history.forward()
```

with:

```ts
    else if (e.key === ']') history.forward()
    else if (e.key === 'm') app.setMode(app.mode === 'map' ? 'hood' : 'map')
```

- [ ] **Step 5: Append failing tests to `src/lib/ui/Stage.test.ts`**, inside the `describe('Stage', …)` block, before its closing `})`. Also change the first import line to import `fireEvent`:

```ts
import { fireEvent, render, screen } from '@testing-library/svelte'
```

```ts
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
```

- [ ] **Step 6: Run `npx vitest run src/lib/ui/Stage.test.ts`, then `npm test` and `npm run check`.** Expected: all pass, with 0 errors and 0 warnings.

- [ ] **Step 7: Commit**

```bash
git add src/lib/ui/Neighborhood.svelte src/lib/ui/Stage.svelte src/lib/ui/Stage.test.ts src/lib/ui/map/BundleMap.svelte src/App.svelte
git commit -m "feat(ui): stage mode bar (Neighborhood / Bundle map, m key); neighborhood view moved to its own component"
```

---

### Task 8: Bundle map component and runtime dock

**Files:**
- Create: `src/lib/ui/map/MapDock.svelte`
- Replace: `src/lib/ui/map/BundleMap.svelte`
- Test: `src/lib/ui/map/BundleMap.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/ui/map/BundleMap.test.ts`:**

```ts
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
```

- [ ] **Step 2: Run `npx vitest run src/lib/ui/map/BundleMap.test.ts`.** Expected: FAIL, because the placeholder has no canvas or dock.

- [ ] **Step 3: Create `src/lib/ui/map/MapDock.svelte`:**

```svelte
<script lang="ts">
  import type { DockFamily } from '../../map/territories'

  let { families, pressed, onpress }: { families: DockFamily[]; pressed: string | null; onpress: (family: string | null) => void } =
    $props()
</script>

{#if families.length}
  <nav class="dock" aria-label="Runtime families">
    <div class="label head">Runtime</div>
    {#each families as f (f.family)}
      <button
        class="tab mono"
        aria-pressed={pressed === f.family}
        title="{f.family}: {f.count} uses in {f.cells.length} cells"
        onclick={() => onpress(pressed === f.family ? null : f.family)}
      >
        <span class="name">{f.label}</span>
        <span class="count">×{f.count}</span>
      </button>
    {/each}
  </nav>
{/if}

<style>
  .dock {
    position: absolute; right: var(--tp-space-4); top: var(--tp-space-4); bottom: var(--tp-space-4);
    display: flex; flex-direction: column; gap: var(--tp-space-2); width: 96px; overflow-y: auto; z-index: 2;
  }
  .head { text-align: center; color: var(--tp-text-2); padding-bottom: var(--tp-space-1); }
  .tab {
    display: grid; justify-items: center; padding: 4px 6px 4px 12px;
    background: var(--tp-panel); color: var(--tp-bedrock); font-size: var(--tp-fs-xs);
    border: var(--tp-line) solid var(--tp-bedrock); border-radius: var(--tp-radius-sm);
    clip-path: polygon(8px 0, 100% 0, 100% 100%, 8px 100%, 0 50%);
  }
  .count { color: var(--tp-text-muted); font-size: var(--tp-fs-2xs); }
  .tab:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .tab[aria-pressed='true'] { background: var(--tp-focus); border-color: var(--tp-focus); color: var(--tp-on-focus); }
  .tab[aria-pressed='true'] .count { color: var(--tp-on-focus); }
</style>
```

- [ ] **Step 4: Replace `src/lib/ui/map/BundleMap.svelte` with:**

```svelte
<script lang="ts">
  import { untrack } from 'svelte'
  import { app } from '../../app/state.svelte'
  import { buildTerritories } from '../../map/territories'
  import { packTerritories, PITCH_X, type PlacedCell } from '../../map/pack'
  import { easeOut, fitAll, fitRect, focusCamera, lerpCamera, panBy, toWorld, viewRect, zoomAt, type Camera } from '../../map/camera'
  import { detailFor, OVERLAY_MAX, visibleCells } from '../../map/lod'
  import { hitTest, type Hit } from '../../map/hit'
  import { drawMap, readColors } from '../../map/draw'
  import { nearestInDirection, type Dir } from '../../stage/nav'
  import { HEX_R, PLATE, type LaidNode } from '../../stage/layout'
  import HexCell from '../graph/HexCell.svelte'
  import SealedPlate from '../graph/SealedPlate.svelte'
  import MapDock from './MapDock.svelte'

  let width = $state(0)
  let height = $state(0)
  let host: HTMLElement | undefined = $state()
  let canvas: HTMLCanvasElement | undefined = $state()
  let overlaySvg: SVGSVGElement | undefined = $state()

  const tmap = $derived(app.model ? buildTerritories(app.model) : null)
  const layout = $derived(tmap ? packTerritories(tmap) : null)

  let cam = $state<Camera>({ tx: 0, ty: 0, k: 1 })
  let hoverId = $state<string | null>(null)
  let hoverTerritory = $state<string | null>(null)
  let cursorTerritory = $state<string | null>(null)
  let family = $state<string | null>(null)

  const detail = $derived(detailFor(cam.k))
  const visible = $derived(layout && detail === 'cells' && width ? visibleCells(layout, viewRect(cam, width, height)) : [])
  const overlay = $derived(visible.length > 0 && visible.length <= OVERLAY_MAX)
  const highlight = $derived.by(() => {
    if (!app.model || !tmap) return null
    const h = hoverId ? app.model.byId.get(hoverId) : undefined
    if (h) return new Set([h.id, ...h.callers, ...h.callees])
    const f = family ? tmap.dock.find((d) => d.family === family) : undefined
    return f ? new Set(f.cells) : null
  })
  const summary = $derived(layout ? `${layout.cells.length} cells · ${layout.territories.length} territories` : '')

  // ---- camera placement and flights ----
  let anim = 0
  function durationMs(): number {
    const v = host ? getComputedStyle(host).getPropertyValue('--tp-dur-refocus').trim() : ''
    const n = parseFloat(v)
    if (!Number.isFinite(n)) return 320
    return v.endsWith('ms') ? n : n * 1000
  }
  function fly(to: Camera) {
    cancelAnimationFrame(anim)
    const from = cam
    const dur = durationMs()
    if (dur < 20) {
      cam = to
      return
    }
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur)
      cam = lerpCamera(from, to, easeOut(t))
      if (t < 1) anim = requestAnimationFrame(step)
    }
    anim = requestAnimationFrame(step)
  }
  function flyToTerritory(key: string) {
    const t = layout?.territoryByKey.get(key)
    if (!t) return
    cursorTerritory = key
    fly(fitRect(t, width, height))
  }

  // Place the camera when a layout first has a size; fly when the focus changes from outside the map.
  let placedFor: unknown = null
  let lastFocus: string | null = null
  $effect(() => {
    const L = layout
    const f = app.focusId
    if (!L || !width || !height) return
    untrack(() => {
      if (placedFor !== L) {
        placedFor = L
        lastFocus = f
        cam = (f && focusCamera(L, f, width, height)) || fitAll(L, width, height)
        return
      }
      if (f === lastFocus) return
      lastFocus = f
      const p = f ? L.cellById.get(f) : undefined
      if (!p) return
      const v = viewRect(cam, width, height)
      const inView = detailFor(cam.k) === 'cells' && p.x >= v.x && p.x <= v.x + v.w && p.y >= v.y && p.y <= v.y + v.h
      if (!inView) fly(focusCamera(L, p.id, width, height)!)
    })
  })
  $effect(() => () => cancelAnimationFrame(anim))

  // ---- drawing ----
  $effect(() => {
    if (!canvas || !layout || !app.model || !width || !height) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return // jsdom
    void app.theme // redraw with the new token colors when the theme changes
    const dpr = window.devicePixelRatio || 1
    const bw = Math.round(width * dpr)
    const bh = Math.round(height * dpr)
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawMap(
      ctx,
      layout,
      app.model,
      { cam, vw: width, vh: height, detail, focusId: app.focusId, hoverId, hoverTerritory, cursorTerritory, highlight, overlay },
      readColors(canvas),
    )
  })

  // ---- pointer ----
  let drag: { x: number; y: number; moved: boolean } | null = null
  function hitAt(e: MouseEvent): Hit {
    if (!layout || !host) return null
    const r = host.getBoundingClientRect()
    const [wx, wy] = toWorld(cam, e.clientX - r.left, e.clientY - r.top)
    return hitTest(layout, wx, wy, detail)
  }
  function onWheel(e: WheelEvent) {
    if (!host) return
    e.preventDefault()
    cancelAnimationFrame(anim)
    const r = host.getBoundingClientRect()
    cam = zoomAt(cam, e.clientX - r.left, e.clientY - r.top, Math.pow(1.0015, -e.deltaY))
  }
  function onDown(e: PointerEvent) {
    if (e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, moved: false }
  }
  function onMove(e: PointerEvent) {
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (drag.moved || Math.abs(dx) + Math.abs(dy) > 3) {
        drag.moved = true
        cancelAnimationFrame(anim)
        cam = panBy(cam, dx, dy)
        drag.x = e.clientX
        drag.y = e.clientY
      }
      return
    }
    const h = hitAt(e)
    hoverId = h?.kind === 'cell' ? h.id : null
    hoverTerritory = h?.kind === 'territory' ? h.key : h?.kind === 'cell' ? (layout?.cellById.get(h.id)?.territory ?? null) : null
  }
  function onUp(e: PointerEvent) {
    const d = drag
    drag = null
    if (!d || d.moved) return
    if ((e.target as Element).closest?.('[data-key]')) return // overlay cells handle their own clicks
    const h = hitAt(e)
    if (h?.kind === 'territory') flyToTerritory(h.key)
    else if (h?.kind === 'cell') activate(h.id)
  }
  function onLeave() {
    drag = null
    hoverId = null
    hoverTerritory = null
  }
  function onDbl(e: MouseEvent) {
    const h = hitAt(e)
    if (h?.kind === 'cell') app.go(h.id, 'hood')
  }

  /** First activation selects; activating the selected cell opens it in the neighborhood. */
  function activate(id: string) {
    if (app.focusId === id) app.go(id, 'hood')
    else app.go(id)
  }

  // ---- keyboard ----
  const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
  function zoomCenter(f: number) {
    cancelAnimationFrame(anim)
    cam = zoomAt(cam, width / 2, height / 2, f)
  }
  function onKey(e: KeyboardEvent) {
    if (!layout || !width) return
    const onCell = !!(e.target as Element).closest?.('[data-key]')
    const dir = DIRS[e.key]
    if (e.key === '+' || e.key === '=') zoomCenter(1.25)
    else if (e.key === '-') zoomCenter(0.8)
    else if (e.key === '0') fly(fitAll(layout, width, height))
    else if (e.key === 'Escape') {
      const all = fitAll(layout, width, height)
      if (cam.k > all.k * 1.05) fly(all)
      else app.back()
    } else if (dir && overlay && overlaySvg) {
      const pts = visible.map((c) => ({ key: c.id, x: c.x, y: c.y }))
      const current = (document.activeElement as Element | null)?.closest('[data-key]')?.getAttribute('data-key')
      const next = current ? nearestInDirection(pts, current, dir) : (pts.find((p) => p.key === app.focusId)?.key ?? pts[0]?.key)
      if (next) overlaySvg.querySelector<SVGGElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
    } else if (dir) {
      const pts = layout.territories.map((t) => ({ key: t.key, x: t.x + t.w / 2, y: t.y + t.h / 2 }))
      const here = cursorTerritory ?? (app.focusId ? layout.cellById.get(app.focusId)?.territory : undefined) ?? pts[0]?.key
      cursorTerritory = cursorTerritory && here ? (nearestInDirection(pts, here, dir) ?? here) : (here ?? null)
    } else if (e.key === 'Enter' && !onCell && cursorTerritory) flyToTerritory(cursorTerritory)
    else return
    e.preventDefault()
  }

  // ---- SVG overlay nodes (reuse the neighborhood components) ----
  function overlayNode(p: PlacedCell): LaidNode {
    const c = app.model!.byId.get(p.id)!
    const sealed = c.tier === 'sealed'
    const focus = c.id === app.focusId
    const s = Math.min(1, cam.k)
    const w = sealed ? PLATE.w * s : 2 * (focus ? HEX_R.focus : HEX_R.cell) * s
    const maxChars = Math.max(4, Math.floor((PITCH_X * cam.k) / 7.5))
    const label = c.name.length > maxChars ? `${c.name.slice(0, maxChars - 1)}…` : c.name
    return {
      key: c.id,
      kind: sealed ? 'sealed' : focus ? 'focus' : 'cell',
      column: 'callees',
      x: p.x * cam.k + cam.tx,
      y: p.y * cam.k + cam.ty,
      w,
      h: sealed ? PLATE.compactH * s : w,
      label,
      sub: sealed ? (c.packageKey ?? 'sealed') : `depth ${tmap?.depth.get(c.id) ?? 0}`,
      title: c.name,
      cellId: c.id,
      isRoot: c.isRoot,
      stub: 0,
      compact: true,
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="map"
  aria-label="Bundle map"
  bind:this={host}
  bind:clientWidth={width}
  bind:clientHeight={height}
  onwheel={onWheel}
  onpointerdown={onDown}
  onpointermove={onMove}
  onpointerup={onUp}
  onpointerleave={onLeave}
  ondblclick={onDbl}
  onkeydown={onKey}
>
  {#if layout && layout.cells.length === 0}
    <div class="empty label">This graph has no cells</div>
  {:else if layout}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_interactive_element_to_noninteractive_role -->
    <canvas bind:this={canvas} tabindex="0" role="img" aria-label="Bundle map: {layout.cells.length} cells in {layout.territories.length} territories" style="width: {width}px; height: {height}px"></canvas>

    {#if overlay}
      <svg class="overlay" bind:this={overlaySvg} width={width} height={height} role="group" aria-label="Visible cells">
        <defs>
          <pattern id="tp-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line class="hatch-line" x1="0" y1="0" x2="0" y2="6" />
          </pattern>
        </defs>
        {#each visible as p (p.id)}
          {@const n = overlayNode(p)}
          <g class="slot" class:dim={highlight && !highlight.has(p.id)}>
            {#if n.kind === 'sealed'}
              <SealedPlate node={n} onactivate={activate} />
            {:else}
              <HexCell node={n} onactivate={activate} />
            {/if}
          </g>
        {/each}
      </svg>
    {/if}

    <div class="info label mono" aria-hidden="true">{summary} · {detail}</div>
    {#if tmap}
      <MapDock families={tmap.dock} pressed={family} onpress={(f) => (family = f)} />
    {/if}
  {/if}
</section>

<style>
  .map { position: relative; min-width: 0; min-height: 0; overflow: hidden; background: var(--tp-stage-bg); cursor: grab; touch-action: none; }
  .map:active { cursor: grabbing; }
  canvas { position: absolute; inset: 0; display: block; }
  canvas:focus-visible { outline: 2px solid var(--tp-focus); outline-offset: -2px; }
  .overlay { position: absolute; inset: 0; pointer-events: none; }
  .overlay .slot { pointer-events: auto; transition: opacity var(--tp-dur-fast); }
  .overlay .slot.dim { opacity: 0.25; }
  .overlay :global(.node) { transition: none; }
  .hatch-line { stroke: var(--tp-sealed-strong); stroke-width: 2; opacity: 0.5; }
  .info { position: absolute; left: var(--tp-space-5); bottom: var(--tp-space-4); color: var(--tp-text-muted); pointer-events: none; }
  .empty { display: grid; place-content: center; height: 100%; color: var(--tp-text-muted); }
</style>
```

- [ ] **Step 5: Run `npx vitest run src/lib/ui/map/BundleMap.test.ts`, then `npm test` and `npm run check`.** Expected: all pass, with 0 errors and 0 warnings. If svelte-check reports an a11y warning on a different element than the `svelte-ignore` comments cover, STOP and report the exact warning.

- [ ] **Step 6: Commit**

```bash
git add src/lib/ui/map/MapDock.svelte src/lib/ui/map/BundleMap.svelte src/lib/ui/map/BundleMap.test.ts
git commit -m "feat(ui): bundle map with pan/zoom canvas, level of detail, SVG overlay cells, runtime dock"
```

---

### Task 9: Verification (controller, not a worker)

- [ ] `sha256sum -c design-system/topos/SEAL.sha256`, `npm test`, `npm run check`, `npm run build`
- [ ] Raw hex check: `grep -rnE '#[0-9A-Fa-f]{6}' src --include=*.svelte` returns nothing.
- [ ] Headless screenshots: the bhttpd sample and `?graph=samples/synthetic-3000.graph.json`, each at the bundle level and focused on a cell (`#/map/<ref>`).
- [ ] Manual sanity: Phosphor theme on the map, and keyboard focus visible on the canvas.
