<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Topos Viewer MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, read-only Svelte 5 web app that loads a Binaric graph JSON (`binaric bundle inspect <file.bnr> --graph-json`) and lets a human browse cells through a two-hop neighborhood graph, plus a readable, annotated s-expr "readout".

**Architecture:** Pure TypeScript core (`src/lib/graph`, `src/lib/stage`, `src/lib/readout`, `src/lib/app/*.ts`) does all the data work and is unit-tested against the real fixture. Thin Svelte 5 components (`src/lib/ui`) render that data using only the sealed `--tp-*` CSS tokens. CodeMirror 6 (read-only for now) renders the readout, so the editor phase reuses it. App state lives in one runes-based store (`state.svelte.ts`); the URL hash (`#/cell/<name>`) holds the focus cell, so back/forward and deep links work natively.

**Tech Stack:** Svelte 5 (runes) + TypeScript + Vite (create-vite `svelte-ts` template), Vitest + jsdom + @testing-library/svelte, CodeMirror 6. No React, no SvelteKit, no CSS framework.

---

## Read before starting (every task)

1. **Design law:** `design-system/topos/MASTER.md` (sealed v1.1) and `design-system/topos/tokens.css`. **Never edit either file.** Components use **only** `var(--tp-*)` tokens: no raw hex colors, no `--ast-*` primitives. Run `sha256sum -c design-system/topos/SEAL.sha256` before you start; if it fails, STOP and report.
2. **Data law:** `Schema.md` (graph JSON contract, schema v1).
3. **Vocabulary:** bundle = `.bnr`; graph = the JSON; **cell** = one subgraph; **sealed cell** = `subgraph.sealed === true` (from a signed package, with `origin`); **bedrock** = an op with `kind: "bedrock"` (a runtime contract, *not* a cell). Inside a cell, nodes are called **ops**.
4. **Fixture facts** (the sample graph, `public/samples/bhttpd.graph.json`): 46 cells, 12 sealed, roots `serve_http` and `serve_https`, entry `serve_http`. Sealed packages are `binaric-http@2` and `binaric-primitives-pure@1`. There are 10 bedrock families and 28 distinct bedrock contracts. The bundle is **unsigned**.
5. Git: work on branch `feat/viewer-mvp`. Stage files **by explicit path** only (never `git add -A` or `.`). Never stage `lcars.webp`, `theme.jpeg`, `*.bnr`, `.claude/`, `.playwright-mcp/`.
6. Do not add dependencies beyond those listed in Task 1.

## File map

| File | Responsibility |
|---|---|
| `src/lib/graph/schema.ts` | TS types mirroring Schema.md |
| `src/lib/graph/load.ts` | `parseGraph(text)`: JSON parse + schema guard |
| `src/lib/graph/model.ts` | `buildModel(doc)`: cells, tiers, callers/callees, bedrock refs, packages |
| `src/lib/graph/neighborhood.ts` | `neighborhood(model, id, hops)` + `rootPath(model, id)` |
| `src/lib/stage/geometry.ts` | `elbow()` orthogonal conduit path |
| `src/lib/stage/layout.ts` | `layoutHood(hood, w, h)`: pixel positions + edge paths |
| `src/lib/stage/nav.ts` | `nearestInDirection()` for arrow-key graph navigation |
| `src/lib/readout/readout.ts` | `buildReadout(cell, model)`: region bands, line notes, call links |
| `src/lib/readout/sexpr-lang.ts` | CodeMirror stream language + highlight style |
| `src/lib/readout/decorations.ts` | CodeMirror decorations built from a `Readout` |
| `src/lib/app/route.ts` | hash parse/format, cell ref resolution |
| `src/lib/app/format.ts` | signature badge, op counts, truncation, linear types |
| `src/lib/app/index-groups.ts` | cell-index grouping and filtering |
| `src/lib/app/state.svelte.ts` | the single app store |
| `src/lib/ui/*.svelte` | shell components (TopBar, CellIndex, Stage, Inspector, StatusBar, tabs) |
| `src/lib/ui/graph/*.svelte` | HexCell, SealedPlate, BedrockTab |
| `src/lib/ui/icons/Lock.svelte` | lock glyph (HTML) |
| `src/test/fixture.ts` | test helper loading the fixture |

---

### Task 1: Scaffold, tooling, tokens, sample graph

**Files:**
- Create: `.gitignore`, `package.json`, `vite.config.ts`, `tsconfig*.json`, `svelte.config.js` (from template), `index.html`, `src/main.ts`, `src/App.svelte`, `src/styles/global.css`, `src/test-setup.ts`, `src/vite-env.d.ts` (template), `public/samples/bhttpd.graph.json`

- [ ] **Step 1: Branch**

```bash
cd /home/lpreimesberger/projects/topos
git checkout -b feat/viewer-mvp
```

- [ ] **Step 2: Generate the template outside the repo and copy it in**

```bash
rm -rf /tmp/topos-scaffold
cd /tmp && npm create vite@latest topos-scaffold -- --template svelte-ts
cd /tmp/topos-scaffold
cp package.json vite.config.ts svelte.config.js index.html tsconfig.json tsconfig.app.json tsconfig.node.json /home/lpreimesberger/projects/topos/
mkdir -p /home/lpreimesberger/projects/topos/src && cp src/vite-env.d.ts /home/lpreimesberger/projects/topos/src/ 2>/dev/null || true
```

If the prompt asks anything, accept the defaults. If any of the listed files doesn't exist in the template, copy what exists and report which file was missing. Do **not** copy the template's `src/App.svelte`, `src/app.css`, `src/lib/Counter.svelte`, `src/assets/` or `public/vite.svg`.

- [ ] **Step 3: Set the package name and scripts**

In `/home/lpreimesberger/projects/topos/package.json`, set `"name": "topos"` and make the `scripts` block exactly:

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "check": "svelte-check --tsconfig ./tsconfig.app.json",
  "test": "vitest run",
  "sample": "mkdir -p public/samples && binaric bundle inspect bhttpd-0.1+1.bnr --graph-json > public/samples/bhttpd.graph.json"
}
```

- [ ] **Step 4: Install dependencies**

```bash
cd /home/lpreimesberger/projects/topos
npm install
npm install codemirror @codemirror/view @codemirror/state @codemirror/language @lezer/highlight
npm install -D vitest jsdom@26 @testing-library/svelte @testing-library/jest-dom
```

Expected: completes without `ERESOLVE` errors. If a peer conflict appears, report it verbatim. Do not use `--force` or `--legacy-peer-deps`.

`jsdom@26` is pinned on purpose: jsdom 27 fails with `ERR_REQUIRE_ESM` on this machine's Node 22.11.

Troubleshooting: if `vite`/`vitest` later fails with `Cannot find native binding` (rolldown), run `npm ls rolldown` to read its version, then `npm i --no-save @rolldown/binding-linux-x64-gnu@<that version>`, and mention it in your report.

- [ ] **Step 5: Write `vite.config.ts`** (replace the template's file)

```ts
import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  plugins: [svelte()],
  base: './',
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
})
```

- [ ] **Step 6: Exclude tests from svelte-check**

In `tsconfig.app.json`, add (or extend) a top-level `"exclude"` array so it contains `"src/**/*.test.ts"` and `"src/test/**"`. Leave all other template settings untouched.

- [ ] **Step 7: Write `src/test-setup.ts`**

```ts
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/svelte'
import { afterEach } from 'vitest'

// vitest globals are off, so testing-library cannot auto-clean between tests.
afterEach(() => cleanup())

// jsdom has no ResizeObserver; Svelte's bind:clientWidth needs one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
```

- [ ] **Step 8: Write `index.html`** (replace)

```html
<!doctype html>
<html lang="en" data-theme="astrogation">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Topos · Binaric graph browser</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&family=Space+Grotesk:wght@400;500;600&display=swap" rel="stylesheet" />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 9: Write `src/styles/global.css`**

```css
@import '../../design-system/topos/tokens.css';
@import '../../design-system/topos/themes/phosphor.css';

*, *::before, *::after { box-sizing: border-box; }
html, body, #app { height: 100%; margin: 0; }
body {
  background: var(--tp-bg);
  color: var(--tp-text);
  font: var(--tp-fs-md)/1.45 var(--tp-font-ui);
  -webkit-font-smoothing: antialiased;
}
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
:focus-visible { outline: 2px solid var(--tp-focus); outline-offset: 2px; }
.mono { font-family: var(--tp-font-mono); }
.label {
  font-family: var(--tp-font-mono);
  font-size: var(--tp-fs-xs);
  letter-spacing: var(--tp-tracking-label);
  text-transform: uppercase;
  color: var(--tp-text-muted);
}
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0ms !important; animation-duration: 0ms !important; }
}
```

- [ ] **Step 10: Write `src/main.ts`** (replace)

```ts
import { mount } from 'svelte'
import './styles/global.css'
import App from './App.svelte'

const app = mount(App, { target: document.getElementById('app')! })
export default app
```

- [ ] **Step 11: Write a placeholder `src/App.svelte`**

```svelte
<main class="label">Topos</main>
```

- [ ] **Step 12: Write `.gitignore`**

```
node_modules/
dist/
.playwright-mcp/
.claude/settings.local.json
*.log
```

- [ ] **Step 13: Generate the sample graph**

```bash
npm run sample
python3 -c "import json;d=json.load(open('public/samples/bhttpd.graph.json'));print(d['schema_version'],len(d['subgraphs']),sum(s['sealed'] for s in d['subgraphs']))"
```

Expected output: `1 46 12`

- [ ] **Step 14: Verify the toolchain**

```bash
npm run check && npm run build && npx vitest run --passWithNoTests
```

Expected: svelte-check reports 0 errors, the build writes `dist/`, and vitest exits 0.

- [ ] **Step 15: Commit**

```bash
git add .gitignore package.json package-lock.json vite.config.ts svelte.config.js tsconfig.json tsconfig.app.json tsconfig.node.json index.html src/main.ts src/App.svelte src/styles/global.css src/test-setup.ts public/samples/bhttpd.graph.json CLAUDE.md design-system Schema.md docs
git add src/vite-env.d.ts 2>/dev/null || true
git commit -m "chore: scaffold Svelte 5 + Vite app with sealed Topos tokens and sample graph"
```

---

### Task 2: Graph schema types + loader

**Files:**
- Create: `src/lib/graph/schema.ts`, `src/lib/graph/load.ts`, `src/test/fixture.ts`
- Test: `src/lib/graph/load.test.ts`

- [ ] **Step 1: Write `src/lib/graph/schema.ts`** (types only, mirrors Schema.md)

```ts
// Mirrors Schema.md (graph JSON, schema_version 1). Consumers must tolerate unknown future values.
export interface SexprSpan {
  start_line: number; start_col: number; end_line: number; end_col: number
  start_byte: number; end_byte: number
}
export interface PortJson {
  index: number; name?: string; type: string; is_linear: boolean; cap_resource: string | null
}
export type EndpointJson =
  | { kind: 'region_arg'; region: number; port: number }
  | { kind: 'node_out'; node: number; port: number }
  | { kind: 'node_in'; node: number; port: number }
  | { kind: 'region_result'; region: number; port: number }
export interface EdgeGraphJson {
  from: EndpointJson; to: EndpointJson; type: string; is_linear: boolean; cap_resource: string | null
}
export type NodeKind =
  | 'const' | 'prim' | 'bedrock' | 'call' | 'gamma' | 'theta' | 'inject'
  | 'match' | 'par' | 'spawn' | 'seq' | 'hole'
export interface Provenance { subgraph: string; region: number; node: number }
export interface NodeGraphJson {
  id: number
  kind: NodeKind | (string & {})
  label: string
  sexpr_span?: SexprSpan
  child_regions: number[]
  inputs: PortJson[]
  outputs: PortJson[]
  is_linear_touching: boolean
  provenance: Provenance
  lit_kind?: 'i64' | 'bool' | 'str' | 'bytes'
  lit_value?: string
  prim?: string
  bedrock?: string
  contract_id?: string
  cap_law?: string
  effect?: string
  call_target?: string
  call_target_name?: string
  call_target_sealed?: boolean
  inject_tag?: number
  sum_type?: string
  hole_type?: string
}
export type RegionRole =
  | 'body' | 'gamma_false' | 'gamma_true' | 'theta_body' | 'match_arm' | 'par_branch'
export interface RegionGraphJson {
  id: number
  parent_node: number | null
  role: RegionRole | (string & {})
  arm_index?: number
  sexpr_span?: SexprSpan
  args: PortJson[]
  results: PortJson[]
  nodes: NodeGraphJson[]
  edges: EdgeGraphJson[]
}
export interface CellOrigin {
  kind: 'package'; package: string; seq: number; author_fingerprint: string
  bundle_id: string; license: string; imported_root?: string; mirror_url?: string
}
export interface DebugVarNames {
  region_args?: Record<string, string>
  node_outputs?: Record<string, string>
}
export interface SubgraphGraphJson {
  hash: string | null
  name: string | null
  is_root: boolean
  sealed: boolean
  origin?: CellOrigin
  declared_effects: number
  declared_effect_names: string[]
  derived_effects: number | null
  derived_effect_names: string[]
  body_region: number
  sexpr: string
  var_names?: DebugVarNames
  call_targets: string[]
  regions: RegionGraphJson[]
}
export interface BundleSignerJson {
  alg: string; pubkey_sha256: string; verdict: 'valid' | 'invalid' | 'unknown_alg'
}
export interface BundleRootJson {
  name: string; hash: string
  imports: { contracts: string[]; entry_caps: string[]; effects: number }
}
export interface BundleGraphMeta {
  bundle_id: string
  bundle_version: number
  hash_version: number
  file_bytes: number
  signature_status: string
  signers?: BundleSignerJson[]
  meta?: string | null
  sidecars_present: string[]
  roots: BundleRootJson[]
  names: { name: string; hash: string }[]
}
export interface GraphJsonDocument {
  schema_version: 1
  source_kind: 'bundle' | 'store' | 'session' | 'sexpr'
  bundle?: BundleGraphMeta
  entry: string | null
  subgraphs: SubgraphGraphJson[]
  open_holes?: unknown[]
  open_linear_obligations?: unknown[]
}
```

- [ ] **Step 2: Write `src/test/fixture.ts`**

```ts
import { readFileSync } from 'node:fs'
import { parseGraph } from '../lib/graph/load'

export function fixtureText(): string {
  return readFileSync('public/samples/bhttpd.graph.json', 'utf8')
}
export function fixtureDoc() {
  return parseGraph(fixtureText())
}
```

- [ ] **Step 3: Write the failing test `src/lib/graph/load.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { GraphLoadError, parseGraph } from './load'
import { fixtureText } from '../../test/fixture'

describe('parseGraph', () => {
  it('parses the sample bundle graph', () => {
    const doc = parseGraph(fixtureText())
    expect(doc.schema_version).toBe(1)
    expect(doc.source_kind).toBe('bundle')
    expect(doc.subgraphs).toHaveLength(46)
  })
  it('rejects text that is not JSON', () => {
    expect(() => parseGraph('{nope')).toThrow(GraphLoadError)
    expect(() => parseGraph('{nope')).toThrow(/Not valid JSON/)
  })
  it('rejects an unsupported schema version', () => {
    expect(() => parseGraph('{"schema_version":2,"subgraphs":[]}')).toThrow(/Unsupported schema_version 2/)
  })
  it('rejects a document without subgraphs', () => {
    expect(() => parseGraph('{"schema_version":1}')).toThrow(/no subgraphs/)
  })
  it('rejects a non-object', () => {
    expect(() => parseGraph('42')).toThrow(/must be an object/)
  })
})
```

- [ ] **Step 4: Run it and confirm it fails**

Run: `npx vitest run src/lib/graph/load.test.ts`
Expected: FAIL (cannot resolve `./load`).

- [ ] **Step 5: Write `src/lib/graph/load.ts`**

```ts
import type { GraphJsonDocument } from './schema'

export const SUPPORTED_SCHEMA = 1

export class GraphLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GraphLoadError'
  }
}

export function parseGraph(text: string): GraphJsonDocument {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    throw new GraphLoadError(`Not valid JSON: ${(e as Error).message}`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new GraphLoadError('Graph JSON must be an object')
  }
  const doc = raw as Partial<GraphJsonDocument>
  if (doc.schema_version !== SUPPORTED_SCHEMA) {
    throw new GraphLoadError(
      `Unsupported schema_version ${String(doc.schema_version)} (Topos reads ${SUPPORTED_SCHEMA})`,
    )
  }
  if (!Array.isArray(doc.subgraphs)) throw new GraphLoadError('Graph JSON has no subgraphs[]')
  return doc as GraphJsonDocument
}
```

- [ ] **Step 6: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/graph/load.test.ts`
Expected: 5 passed.

- [ ] **Step 7: Commit**

```bash
git add src/lib/graph/schema.ts src/lib/graph/load.ts src/lib/graph/load.test.ts src/test/fixture.ts
git commit -m "feat(graph): schema v1 types and guarded loader"
```

---

### Task 3: Graph model (cells, tiers, call relations, bedrock, packages)

**Files:**
- Create: `src/lib/graph/model.ts`
- Modify: `src/test/fixture.ts` (add `fixtureModel`)
- Test: `src/lib/graph/model.test.ts`

- [ ] **Step 1: Add `fixtureModel` to `src/test/fixture.ts`** (append)

```ts
import { buildModel, type GraphModel } from '../lib/graph/model'

let cached: GraphModel | undefined
export function fixtureModel(): GraphModel {
  return (cached ??= buildModel(fixtureDoc()))
}
export function cellByName(name: string) {
  const c = fixtureModel().byName.get(name)
  if (!c) throw new Error(`fixture has no cell ${name}`)
  return c
}
```

- [ ] **Step 2: Write the failing test `src/lib/graph/model.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { bedrockBaseId, bedrockFamily } from './model'
import { cellByName, fixtureModel } from '../../test/fixture'

const names = (ids: string[]) => ids.map((id) => fixtureModel().byId.get(id)!.name).sort()

describe('buildModel', () => {
  it('indexes every cell', () => {
    const m = fixtureModel()
    expect(m.cells).toHaveLength(46)
    expect(m.cells.filter((c) => c.tier === 'sealed')).toHaveLength(12)
    expect(m.roots.map((c) => c.name)).toEqual(['serve_http', 'serve_https'])
    expect(m.entry?.name).toBe('serve_http')
  })
  it('derives callers, callees, bedrock and loop flags', () => {
    const c = cellByName('plain_stream_file')
    expect(c.tier).toBe('local')
    expect(c.hasLoop).toBe(true)
    expect(names(c.callers)).toEqual(['plain_send_file'])
    expect(c.callees).toEqual([])
    expect(c.bedrock.map((b) => b.baseId)).toEqual(['binaric.conn.write/1', 'binaric.fs.read/1'])
    expect(c.bedrock[1]).toMatchObject({ family: 'binaric.fs', op: 'fs.read/1', capLaw: 'preserve', count: 1 })
    expect(names(cellByName('parse_request').callers)).toEqual(['handle_plain', 'handle_tls'])
  })
  it('marks sealed cells with group and package', () => {
    const cut = cellByName('prims/cut')
    expect(cut.tier).toBe('sealed')
    expect(cut.group).toBe('prims')
    expect(cut.packageKey).toBe('binaric-primitives-pure@1')
    const m = fixtureModel()
    expect([...m.packages.keys()].sort()).toEqual(['binaric-http@2', 'binaric-primitives-pure@1'])
  })
  it('groups bedrock contracts by family', () => {
    const m = fixtureModel()
    expect(m.bedrockFamilies.size).toBe(10)
    const total = [...m.bedrockFamilies.values()].reduce((n, refs) => n + refs.length, 0)
    expect(total).toBe(28)
  })
  it('normalizes bedrock ids', () => {
    expect(bedrockBaseId('binaric.chan.send_t/1#abcd')).toBe('binaric.chan.send_t/1')
    expect(bedrockBaseId('binaric.fs.read/1')).toBe('binaric.fs.read/1')
    expect(bedrockFamily('binaric.hw.gpio_watch_t')).toBe('binaric.hw')
  })
})
```

- [ ] **Step 3: Run it and confirm it fails**

Run: `npx vitest run src/lib/graph/model.test.ts`
Expected: FAIL (cannot resolve `./model`).

- [ ] **Step 4: Write `src/lib/graph/model.ts`**

```ts
import type { GraphJsonDocument, NodeGraphJson, SubgraphGraphJson } from './schema'

export type Tier = 'local' | 'sealed'

export interface BedrockRef {
  baseId: string      // contract id without the '#<hash>' suffix
  contractId: string  // full id as emitted
  family: string      // e.g. 'binaric.fs'
  op: string          // baseId without 'binaric.' (display label)
  effect: string
  capLaw: string
  count: number       // ops using it (per cell, or bundle-wide in bedrockFamilies)
}

export interface Cell {
  id: string            // hash, or 'idx:<n>' for uncommitted cells
  hash: string | null
  name: string
  shortHash: string
  isRoot: boolean
  tier: Tier
  group: string | null  // prefix before the last '/', e.g. 'prims'
  hasLoop: boolean
  callees: string[]     // cell ids, deduped, call_targets order, no self
  callers: string[]     // cell ids
  bedrock: BedrockRef[] // sorted by baseId
  packageKey: string | null // 'package@seq' for sealed cells
  raw: SubgraphGraphJson
}

export interface GraphModel {
  doc: GraphJsonDocument
  cells: Cell[]
  byId: Map<string, Cell>
  byName: Map<string, Cell>
  roots: Cell[]
  entry: Cell | null
  packages: Map<string, Cell[]>
  bedrockFamilies: Map<string, BedrockRef[]>
}

export function allNodes(sg: SubgraphGraphJson): NodeGraphJson[] {
  return sg.regions.flatMap((r) => r.nodes)
}

export function bedrockBaseId(contractId: string): string {
  const i = contractId.indexOf('#')
  return i === -1 ? contractId : contractId.slice(0, i)
}

export function bedrockFamily(baseId: string): string {
  return baseId.split('.').slice(0, 2).join('.')
}

function bedrockRefs(sg: SubgraphGraphJson): BedrockRef[] {
  const refs = new Map<string, BedrockRef>()
  for (const n of allNodes(sg)) {
    if (n.kind !== 'bedrock' || !n.contract_id) continue
    const baseId = bedrockBaseId(n.contract_id)
    const prev = refs.get(baseId)
    if (prev) {
      prev.count++
      continue
    }
    refs.set(baseId, {
      baseId,
      contractId: n.contract_id,
      family: bedrockFamily(baseId),
      op: baseId.replace(/^binaric\./, ''),
      effect: n.effect ?? 'pure',
      capLaw: n.cap_law ?? '',
      count: 1,
    })
  }
  return [...refs.values()].sort((a, b) => a.baseId.localeCompare(b.baseId))
}

export function buildModel(doc: GraphJsonDocument): GraphModel {
  const cells: Cell[] = doc.subgraphs.map((sg, i) => {
    const id = sg.hash ?? `idx:${i}`
    const name = sg.name ?? `#${(sg.hash ?? id).slice(0, 12)}`
    const slash = name.lastIndexOf('/')
    return {
      id,
      hash: sg.hash,
      name,
      shortHash: (sg.hash ?? '').slice(0, 12),
      isRoot: sg.is_root,
      tier: sg.sealed ? 'sealed' : 'local',
      group: slash > 0 ? name.slice(0, slash) : null,
      hasLoop: sg.regions.some((r) => r.role === 'theta_body'),
      callees: [],
      callers: [],
      bedrock: bedrockRefs(sg),
      packageKey: sg.origin ? `${sg.origin.package}@${sg.origin.seq}` : null,
      raw: sg,
    }
  })

  const byId = new Map(cells.map((c) => [c.id, c]))
  const byName = new Map(cells.map((c) => [c.name, c]))

  for (const c of cells) {
    const seen = new Set<string>()
    for (const t of c.raw.call_targets) {
      if (t === c.id || seen.has(t) || !byId.has(t)) continue
      seen.add(t)
      c.callees.push(t)
      byId.get(t)!.callers.push(c.id)
    }
  }

  const packages = new Map<string, Cell[]>()
  for (const c of cells) {
    if (!c.packageKey) continue
    const list = packages.get(c.packageKey) ?? []
    list.push(c)
    packages.set(c.packageKey, list)
  }

  const famIndex = new Map<string, Map<string, BedrockRef>>()
  for (const c of cells) {
    for (const r of c.bedrock) {
      const fam = famIndex.get(r.family) ?? new Map<string, BedrockRef>()
      const prev = fam.get(r.baseId)
      if (prev) prev.count += r.count
      else fam.set(r.baseId, { ...r })
      famIndex.set(r.family, fam)
    }
  }
  const bedrockFamilies = new Map<string, BedrockRef[]>(
    [...famIndex.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fam, refs]) => [fam, [...refs.values()].sort((a, b) => a.baseId.localeCompare(b.baseId))]),
  )

  const roots = cells.filter((c) => c.isRoot)
  const entry = (doc.entry ? byId.get(doc.entry) : undefined) ?? roots[0] ?? null

  return { doc, cells, byId, byName, roots, entry, packages, bedrockFamilies }
}
```

- [ ] **Step 5: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/graph/`
Expected: all passed.

- [ ] **Step 6: Commit**

```bash
git add src/lib/graph/model.ts src/lib/graph/model.test.ts src/test/fixture.ts
git commit -m "feat(graph): model with tiers, call relations, bedrock refs, packages"
```

---

### Task 4: Neighborhood + root path

**Files:**
- Create: `src/lib/graph/neighborhood.ts`
- Test: `src/lib/graph/neighborhood.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/graph/neighborhood.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { neighborhood, rootPath, RIGHT_MAX } from './neighborhood'
import { cellByName, fixtureModel } from '../../test/fixture'

const n = (cells: { name: string }[]) => cells.map((c) => c.name).sort()

describe('neighborhood', () => {
  it('plain_stream_file: one caller chain, two bedrock contracts', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_stream_file').id)
    expect(h.focus.name).toBe('plain_stream_file')
    expect(n(h.callers.items)).toEqual(['plain_send_file'])
    expect(n(h.callers2.items)).toEqual(['handle_plain'])
    expect(h.callees.items).toEqual([])
    expect(h.sealed.items).toEqual([])
    expect(h.bedrock.items.map((b) => b.baseId)).toEqual(['binaric.conn.write/1', 'binaric.fs.read/1'])
    const kinds = h.edges.map((e) => e.kind).sort()
    expect(kinds).toEqual(['bedrock', 'bedrock', 'call', 'distant'])
  })
  it('plain_send_file: splits local and sealed callees', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_send_file').id)
    expect(n(h.sealed.items)).toEqual(['prims/contains'])
    expect(h.callees.items).toHaveLength(7)
    expect(h.callees.hidden).toBe(0)
    expect(n(h.callers2.items)).toEqual(['worker_plain'])
  })
  it('parse_request: caps the sealed column with an overflow count', () => {
    const h = neighborhood(fixtureModel(), cellByName('parse_request').id)
    expect(h.callees.items).toEqual([])
    expect(h.sealed.items).toHaveLength(RIGHT_MAX - 1)
    expect(h.sealed.hidden).toBe(7 - (RIGHT_MAX - 1))
    expect(n(h.callers2.items)).toEqual(['worker_plain', 'worker_tls'])
  })
  it('hops=1 omits second-hop callers', () => {
    const h = neighborhood(fixtureModel(), cellByName('plain_stream_file').id, 1)
    expect(h.callers2.items).toEqual([])
    expect(h.edges.some((e) => e.kind === 'distant')).toBe(false)
  })
  it('throws on unknown ids', () => {
    expect(() => neighborhood(fixtureModel(), 'nope')).toThrow(/Unknown cell/)
  })
})

describe('rootPath', () => {
  it('finds the shortest call path from a root', () => {
    const p = rootPath(fixtureModel(), cellByName('plain_stream_file').id).map((c) => c.name)
    expect(p).toEqual(['serve_http', 'serve_loop', 'worker_plain', 'handle_plain', 'plain_send_file', 'plain_stream_file'])
  })
  it('is just the cell for a root', () => {
    expect(rootPath(fixtureModel(), cellByName('serve_http').id).map((c) => c.name)).toEqual(['serve_http'])
  })
})
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/lib/graph/neighborhood.test.ts`
Expected: FAIL (cannot resolve `./neighborhood`).

- [ ] **Step 3: Write `src/lib/graph/neighborhood.ts`**

```ts
import type { BedrockRef, Cell, GraphModel } from './model'

export type EdgeKind = 'call' | 'sealed' | 'bedrock' | 'distant'
export interface HoodEdge { from: string; to: string; kind: EdgeKind }
export interface Column<T> { items: T[]; hidden: number }
export interface Hood {
  focus: Cell
  callers2: Column<Cell>
  callers: Column<Cell>
  callees: Column<Cell>   // local (white-box) callees
  sealed: Column<Cell>    // sealed callees
  bedrock: Column<BedrockRef>
  edges: HoodEdge[]
}

export const COLUMN_MAX = 8
export const RIGHT_MAX = 6

export const bedrockKey = (r: BedrockRef) => `br:${r.baseId}`

/** Keep at most `max` slots: when overflowing, show max-1 items and reserve one slot for "+n more". */
function cap<T>(all: T[], max: number): Column<T> {
  return all.length > max
    ? { items: all.slice(0, max - 1), hidden: all.length - (max - 1) }
    : { items: all, hidden: 0 }
}

export function neighborhood(model: GraphModel, focusId: string, hops: 1 | 2 = 2): Hood {
  const focus = model.byId.get(focusId)
  if (!focus) throw new Error(`Unknown cell ${focusId}`)
  const get = (id: string) => model.byId.get(id)!

  const callers = cap(focus.callers.filter((id) => id !== focus.id).map(get), COLUMN_MAX)
  const calleeCells = focus.callees.map(get)
  const callees = cap(calleeCells.filter((c) => c.tier === 'local'), COLUMN_MAX)
  const sealed = cap(calleeCells.filter((c) => c.tier === 'sealed'), RIGHT_MAX)
  const bedrock = cap(focus.bedrock, RIGHT_MAX)

  const shown = new Set([
    focus.id,
    ...callers.items.map((c) => c.id),
    ...callees.items.map((c) => c.id),
    ...sealed.items.map((c) => c.id),
  ])
  const second: Cell[] = []
  if (hops === 2) {
    for (const c of callers.items) {
      for (const id of c.callers) {
        if (shown.has(id) || second.some((x) => x.id === id)) continue
        second.push(get(id))
      }
    }
  }
  const callers2 = cap(second, COLUMN_MAX)

  const edges: HoodEdge[] = []
  for (const c2 of callers2.items)
    for (const c of callers.items)
      if (c.callers.includes(c2.id)) edges.push({ from: c2.id, to: c.id, kind: 'distant' })
  for (const c of callers.items) edges.push({ from: c.id, to: focus.id, kind: 'call' })
  for (const c of callees.items) edges.push({ from: focus.id, to: c.id, kind: 'call' })
  for (const c of sealed.items) edges.push({ from: focus.id, to: c.id, kind: 'sealed' })
  for (const r of bedrock.items) edges.push({ from: focus.id, to: bedrockKey(r), kind: 'bedrock' })

  return { focus, callers2, callers, callees, sealed, bedrock, edges }
}

/** Shortest call path root → … → cell (BFS from roots in model order). Returns [cell] if unreachable. */
export function rootPath(model: GraphModel, id: string): Cell[] {
  const prev = new Map<string, string | null>()
  const queue: string[] = []
  for (const r of model.roots) {
    prev.set(r.id, null)
    queue.push(r.id)
  }
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === id) break
    for (const next of model.byId.get(cur)!.callees) {
      if (prev.has(next)) continue
      prev.set(next, cur)
      queue.push(next)
    }
  }
  const target = model.byId.get(id)
  if (!target) return []
  if (!prev.has(id)) return [target]
  const path: Cell[] = []
  for (let at: string | null = id; at !== null; at = prev.get(at) ?? null) path.unshift(model.byId.get(at)!)
  return path
}
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/graph/`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/graph/neighborhood.ts src/lib/graph/neighborhood.test.ts
git commit -m "feat(graph): two-hop neighborhood with column caps and root path"
```

---

### Task 5: Stage geometry, layout, keyboard navigation

**Files:**
- Create: `src/lib/stage/geometry.ts`, `src/lib/stage/layout.ts`, `src/lib/stage/nav.ts`
- Test: `src/lib/stage/geometry.test.ts`, `src/lib/stage/layout.test.ts`, `src/lib/stage/nav.test.ts`

- [ ] **Step 1: Write the failing tests**

`src/lib/stage/geometry.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { elbow } from './geometry'

describe('elbow', () => {
  it('is a straight line when y is equal', () => {
    expect(elbow(0, 0, 100, 0)).toBe('M0,0 H100')
  })
  it('routes horizontal-vertical-horizontal with rounded corners', () => {
    expect(elbow(0, 0, 100, 50)).toBe('M0,0 H44 Q50,0 50,6 V44 Q50,50 56,50 H100')
  })
  it('handles upward routes', () => {
    expect(elbow(0, 50, 100, 0)).toBe('M0,50 H44 Q50,50 50,44 V6 Q50,0 56,0 H100')
  })
})
```

`src/lib/stage/layout.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { layoutHood, TAB } from './layout'
import { neighborhood } from '../graph/neighborhood'
import { cellByName, fixtureModel } from '../../test/fixture'

const W = 620, H = 620
const lay = (name: string) => layoutHood(neighborhood(fixtureModel(), cellByName(name).id), W, H)

describe('layoutHood', () => {
  it('centers the focus cell and docks bedrock on the right edge', () => {
    const l = lay('plain_stream_file')
    const focus = l.nodes.find((n) => n.kind === 'focus')!
    expect(focus.x).toBe(Math.round(W * 0.45))
    expect(focus.y).toBe((56 + (H - 72)) / 2)
    const br = l.nodes.filter((n) => n.kind === 'bedrock')
    expect(br).toHaveLength(2)
    for (const b of br) expect(b.x).toBe(W - 8 - TAB.w / 2)
    expect(l.edges).toHaveLength(4)
    for (const e of l.edges) expect(e.d.startsWith('M')).toBe(true)
  })
  it('keeps every node box inside the stage horizontally', () => {
    for (const name of ['plain_stream_file', 'plain_send_file', 'parse_request', 'serve_http']) {
      for (const n of lay(name).nodes) {
        expect(n.x - n.w / 2).toBeGreaterThanOrEqual(0)
        expect(n.x + n.w / 2).toBeLessThanOrEqual(W)
      }
    }
  })
  it('uses compact plates and an overflow marker when the right column is crowded', () => {
    const l = lay('parse_request')
    expect(l.nodes.filter((n) => n.kind === 'sealed').every((n) => n.compact)).toBe(true)
    expect(l.overflow).toContainEqual(expect.objectContaining({ column: 'right', count: 2 }))
  })
  it('labels nodes for humans', () => {
    const l = lay('plain_stream_file')
    expect(l.nodes.find((n) => n.label === 'plain_send_file')?.sub).toBe('hop 1 · caller')
    expect(l.nodes.find((n) => n.label === 'handle_plain')?.kind).toBe('distant')
    expect(l.nodes.find((n) => n.kind === 'bedrock')?.sub).toMatch(/^RUNTIME · /)
  })
})
```

`src/lib/stage/nav.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { nearestInDirection } from './nav'

const nodes = [
  { key: 'a', x: 0, y: 0 },
  { key: 'b', x: 100, y: 0 },
  { key: 'c', x: 100, y: 80 },
  { key: 'd', x: -100, y: 10 },
]

describe('nearestInDirection', () => {
  it('moves right to the closest aligned node', () => expect(nearestInDirection(nodes, 'a', 'right')).toBe('b'))
  it('moves left', () => expect(nearestInDirection(nodes, 'a', 'left')).toBe('d'))
  it('moves down', () => expect(nearestInDirection(nodes, 'b', 'down')).toBe('c'))
  it('returns null when nothing is in that direction', () => expect(nearestInDirection(nodes, 'a', 'up')).toBeNull())
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npx vitest run src/lib/stage/`
Expected: FAIL (modules missing).

- [ ] **Step 3: Write `src/lib/stage/geometry.ts`**

```ts
const f = (n: number) => Math.round(n * 10) / 10

/** Orthogonal "conduit" from (x1,y1) to (x2,y2): horizontal, vertical at the midpoint, horizontal. Rounded corners of radius r. */
export function elbow(x1: number, y1: number, x2: number, y2: number, r = 6): string {
  if (Math.abs(y2 - y1) < 0.5) return `M${f(x1)},${f(y1)} H${f(x2)}`
  const mx = (x1 + x2) / 2
  const dy = y2 > y1 ? 1 : -1
  const dx = x2 >= x1 ? 1 : -1
  const rr = Math.max(0, Math.min(r, Math.abs(y2 - y1) / 2, Math.abs(mx - x1)))
  return (
    `M${f(x1)},${f(y1)} H${f(mx - dx * rr)} Q${f(mx)},${f(y1)} ${f(mx)},${f(y1 + dy * rr)} ` +
    `V${f(y2 - dy * rr)} Q${f(mx)},${f(y2)} ${f(mx + dx * rr)},${f(y2)} H${f(x2)}`
  )
}
```

- [ ] **Step 4: Write `src/lib/stage/layout.ts`**

```ts
import type { Cell } from '../graph/model'
import { bedrockKey, type EdgeKind, type Hood } from '../graph/neighborhood'
import { elbow } from './geometry'

export type LaidKind = 'focus' | 'cell' | 'distant' | 'sealed' | 'bedrock'
export type ColumnName = 'callers2' | 'callers' | 'focus' | 'callees' | 'right'

export interface LaidNode {
  key: string
  kind: LaidKind
  column: ColumnName
  x: number   // center
  y: number   // center
  w: number
  h: number
  label: string
  sub: string
  title: string          // full text for tooltip / aria
  cellId: string | null  // null for bedrock
  isRoot: boolean
  stub: number           // hidden further neighbors (+n)
  compact: boolean
}
export interface LaidEdge { key: string; kind: EdgeKind; d: string }
export interface Overflow { column: ColumnName; x: number; y: number; count: number }
export interface HoodLayout { width: number; height: number; nodes: LaidNode[]; edges: LaidEdge[]; overflow: Overflow[] }

export const COLUMN_X: Record<ColumnName, number> = { callers2: 0.08, callers: 0.25, focus: 0.45, callees: 0.66, right: 0.88 }
export const HEX_R = { focus: 44, cell: 28, distant: 18 } as const
export const PLATE = { w: 116, h: 68, compactH: 40 } as const
export const TAB = { w: 96, h: 28 } as const
export const PAD_TOP = 56
export const PAD_BOTTOM = 72
const RIGHT_FULL_MAX = 4 // more right-column slots than this → compact plates

function spread(n: number, top: number, bottom: number): number[] {
  if (n === 0) return []
  const step = (bottom - top) / n
  return Array.from({ length: n }, (_, i) => top + step * (i + 0.5))
}

type Entry = Omit<LaidNode, 'x' | 'y' | 'column'>

function hexEntry(cell: Cell, kind: 'focus' | 'cell' | 'distant', sub: string, stub: number): Entry {
  const r = HEX_R[kind]
  return {
    key: cell.id, kind, w: 2 * r, h: 2 * r, label: cell.name,
    sub: cell.isRoot && kind !== 'focus' ? `ROOT · ${sub}` : sub,
    title: `${cell.name} · ${cell.shortHash}`, cellId: cell.id, isRoot: cell.isRoot, stub, compact: false,
  }
}

export function layoutHood(hood: Hood, width: number, height: number): HoodLayout {
  const top = PAD_TOP
  const bottom = height - PAD_BOTTOM
  const nodes: LaidNode[] = []
  const overflow: Overflow[] = []
  const colX = (c: ColumnName) => Math.round(width * COLUMN_X[c])

  const place = (column: ColumnName, entries: Entry[], hidden: number) => {
    const ys = spread(entries.length + (hidden ? 1 : 0), top, bottom)
    entries.forEach((e, i) => nodes.push({ ...e, column, x: colX(column), y: ys[i] }))
    if (hidden) overflow.push({ column, x: colX(column), y: ys[ys.length - 1], count: hidden })
  }

  place('callers2', hood.callers2.items.map((c) => hexEntry(c, 'distant', 'hop 2 · caller', c.callers.length)), hood.callers2.hidden)
  place('callers', hood.callers.items.map((c) => hexEntry(c, 'cell', 'hop 1 · caller', 0)), hood.callers.hidden)
  nodes.push({ ...hexEntry(hood.focus, 'focus', 'ACTIVE CELL', 0), column: 'focus', x: colX('focus'), y: (top + bottom) / 2 })
  place('callees', hood.callees.items.map((c) => hexEntry(c, 'cell', 'hop 1 · callee', c.callees.length)), hood.callees.hidden)

  const rightHidden = hood.sealed.hidden + hood.bedrock.hidden
  const rightSlots = hood.sealed.items.length + hood.bedrock.items.length + (rightHidden ? 1 : 0)
  const compact = rightSlots > RIGHT_FULL_MAX
  const right: Entry[] = [
    ...hood.sealed.items.map((c): Entry => ({
      key: c.id, kind: 'sealed', w: PLATE.w, h: compact ? PLATE.compactH : PLATE.h, label: c.name,
      sub: c.packageKey ?? 'sealed', title: `${c.name} · sealed · ${c.packageKey ?? ''}`,
      cellId: c.id, isRoot: false, stub: c.callees.length, compact,
    })),
    ...hood.bedrock.items.map((r): Entry => ({
      key: bedrockKey(r), kind: 'bedrock', w: TAB.w, h: TAB.h, label: r.op, sub: `RUNTIME · ${r.effect}`,
      title: `${r.contractId} · ${r.capLaw}`, cellId: null, isRoot: false, stub: 0, compact,
    })),
  ]
  place('right', right, rightHidden)
  for (const n of nodes) if (n.kind === 'bedrock') n.x = width - 8 - TAB.w / 2

  const byKey = new Map(nodes.map((n) => [n.key, n]))
  const edges: LaidEdge[] = []
  for (const e of hood.edges) {
    const a = byKey.get(e.from)
    const b = byKey.get(e.to)
    if (!a || !b) continue
    edges.push({ key: `${e.from}->${e.to}`, kind: e.kind, d: elbow(a.x + a.w / 2, a.y, b.x - b.w / 2, b.y) })
  }
  return { width, height, nodes, edges, overflow }
}
```

- [ ] **Step 5: Write `src/lib/stage/nav.ts`**

```ts
export type Dir = 'left' | 'right' | 'up' | 'down'
export interface NavPoint { key: string; x: number; y: number }

/** Nearest point in a direction; distance along the axis plus 2× off-axis drift. */
export function nearestInDirection(points: NavPoint[], fromKey: string, dir: Dir): string | null {
  const from = points.find((p) => p.key === fromKey)
  if (!from) return null
  let best: string | null = null
  let bestScore = Infinity
  for (const p of points) {
    if (p.key === fromKey) continue
    const dx = p.x - from.x
    const dy = p.y - from.y
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
    if (along <= 0.5) continue
    const score = along + 2 * across
    if (score < bestScore) {
      bestScore = score
      best = p.key
    }
  }
  return best
}
```

- [ ] **Step 6: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/stage/`
Expected: all passed.

- [ ] **Step 7: Commit**

```bash
git add src/lib/stage/
git commit -m "feat(stage): orthogonal conduits, column layout, directional keyboard nav"
```

---

### Task 6: Readout analysis (region bands, notes, call links)

**Files:**
- Create: `src/lib/readout/readout.ts`
- Test: `src/lib/readout/readout.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/readout/readout.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { buildReadout, ByteIndex } from './readout'
import { cellByName, fixtureModel } from '../../test/fixture'

describe('ByteIndex', () => {
  it('converts UTF-8 byte offsets to string indices', () => {
    const b = new ByteIndex('aθb')
    expect(b.toChar(3)).toBe(2)
    expect(b.slice(1, 3)).toBe('θ')
  })
})

describe('buildReadout', () => {
  it('plain_stream_file: theta band, bedrock notes, loop note', () => {
    const r = buildReadout(cellByName('plain_stream_file'), fixtureModel())
    expect(r.bands).toEqual([{ regionId: 1, role: 'theta_body', glyph: 'θ', fromLine: 4, toLine: 13, depth: 0 }])
    expect(r.notes).toEqual([
      { line: 6, kind: 'bedrock', text: 'RUNTIME binaric.fs.read/1 · preserve' },
      { line: 10, kind: 'bedrock', text: 'RUNTIME binaric.conn.write/1 · preserve' },
      { line: 13, kind: 'loop', text: '⟲ while %cont' },
    ])
    expect(r.links).toEqual([])
  })
  it('plain_send_file: call links point at the callee name, sealed calls get a note', () => {
    const cell = cellByName('plain_send_file')
    const r = buildReadout(cell, fixtureModel())
    const target = cellByName('plain_stream_file').id
    const link = r.links.find((l) => l.targetId === target)!
    expect(cell.raw.sexpr.slice(link.from, link.to)).toBe('@plain_stream_file')
    expect(link.sealed).toBe(false)
    expect(r.notes).toContainEqual({ line: 41, kind: 'sealed-call', text: 'SEALED binaric-primitives-pure@1' })
    expect(r.links.find((l) => l.targetId === cellByName('prims/contains').id)?.sealed).toBe(true)
  })
  it('nests band depth for regions inside regions', () => {
    const r = buildReadout(cellByName('plain_send_file'), fixtureModel())
    expect(r.bands.length).toBeGreaterThan(0)
    expect(Math.max(...r.bands.map((b) => b.depth))).toBeGreaterThan(0)
    expect(r.bands.every((b) => b.fromLine <= b.toLine)).toBe(true)
  })
})
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/lib/readout/readout.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Write `src/lib/readout/readout.ts`**

```ts
import { bedrockBaseId, type Cell, type GraphModel } from '../graph/model'
import type { RegionGraphJson } from '../graph/schema'

export interface RegionBand { regionId: number; role: string; glyph: string; fromLine: number; toLine: number; depth: number }
export type NoteKind = 'bedrock' | 'sealed-call' | 'loop'
export interface LineNote { line: number; kind: NoteKind; text: string }
/** from/to are UTF-16 string indices into cell.raw.sexpr. */
export interface CallLink { from: number; to: number; targetId: string; sealed: boolean }
export interface Readout { bands: RegionBand[]; notes: LineNote[]; links: CallLink[] }

export const ROLE_GLYPH: Record<string, string> = {
  theta_body: 'θ', gamma_false: 'γ', gamma_true: 'γ', match_arm: 'μ', par_branch: '∥',
}

/** sexpr_span byte offsets are UTF-8; JS strings are UTF-16. */
export class ByteIndex {
  private bytes: Uint8Array
  private dec = new TextDecoder()
  constructor(text: string) {
    this.bytes = new TextEncoder().encode(text)
  }
  toChar(byte: number): number {
    return this.dec.decode(this.bytes.subarray(0, byte)).length
  }
  slice(start: number, end: number): string {
    return this.dec.decode(this.bytes.subarray(start, end))
  }
}

const CALL_TARGET = /\((?:call|spawn)\s+([@#][^\s()[\]]+)/
const RESULTS = /\(results\s+(%[^\s()]+)/g

export function buildReadout(cell: Cell, model: GraphModel): Readout {
  const sg = cell.raw
  const idx = new ByteIndex(sg.sexpr)
  const regionOfNode = new Map<number, number>()
  for (const r of sg.regions) for (const n of r.nodes) regionOfNode.set(n.id, r.id)
  const regionById = new Map(sg.regions.map((r) => [r.id, r]))

  const memo = new Map<number, number>()
  const depth = (r: RegionGraphJson): number => {
    if (r.parent_node === null) return -1 // the body itself
    const cached = memo.get(r.id)
    if (cached !== undefined) return cached
    const parent = regionById.get(regionOfNode.get(r.parent_node) ?? -1)
    const d = parent ? depth(parent) + 1 : 0
    memo.set(r.id, d)
    return d
  }

  const bands: RegionBand[] = []
  for (const r of sg.regions) {
    if (r.role === 'body' || !r.sexpr_span) continue
    bands.push({
      regionId: r.id, role: r.role, glyph: ROLE_GLYPH[r.role] ?? '◇',
      fromLine: r.sexpr_span.start_line, toLine: r.sexpr_span.end_line, depth: depth(r),
    })
  }

  const notes: LineNote[] = []
  const links: CallLink[] = []
  for (const r of sg.regions) {
    for (const n of r.nodes) {
      const span = n.sexpr_span
      if (!span) continue
      if (n.kind === 'bedrock' && n.contract_id) {
        notes.push({ line: span.end_line, kind: 'bedrock', text: `RUNTIME ${bedrockBaseId(n.contract_id)} · ${n.cap_law ?? ''}` })
      } else if ((n.kind === 'call' || n.kind === 'spawn') && n.call_target) {
        const text = idx.slice(span.start_byte, span.end_byte)
        const m = CALL_TARGET.exec(text)
        if (m) {
          const from = idx.toChar(span.start_byte) + m.index + m[0].length - m[1].length
          links.push({ from, to: from + m[1].length, targetId: n.call_target, sealed: !!n.call_target_sealed })
        }
        if (n.call_target_sealed) {
          const target = model.byId.get(n.call_target)
          notes.push({ line: span.start_line, kind: 'sealed-call', text: `SEALED ${target?.packageKey ?? 'package'}` })
        }
      } else if (n.kind === 'theta') {
        const body = regionById.get(n.child_regions[0])
        if (body?.sexpr_span) {
          const text = idx.slice(body.sexpr_span.start_byte, body.sexpr_span.end_byte)
          const all = [...text.matchAll(RESULTS)]
          const last = all[all.length - 1]
          if (last) notes.push({ line: body.sexpr_span.end_line, kind: 'loop', text: `⟲ while ${last[1]}` })
        }
      }
    }
  }
  notes.sort((a, b) => a.line - b.line)
  return { bands, notes, links }
}
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/readout/`
Expected: all passed. If the exact line numbers in the first two tests differ, **do not change the expected values**. Report the actual values instead; they were taken from the real fixture.

- [ ] **Step 5: Commit**

```bash
git add src/lib/readout/readout.ts src/lib/readout/readout.test.ts
git commit -m "feat(readout): region bands, runtime/sealed/loop notes, call links from sexpr spans"
```

---

### Task 7: Routing, formatting helpers, index grouping, app store

**Files:**
- Create: `src/lib/app/route.ts`, `src/lib/app/format.ts`, `src/lib/app/index-groups.ts`, `src/lib/app/state.svelte.ts`
- Test: `src/lib/app/route.test.ts`, `src/lib/app/format.test.ts`, `src/lib/app/index-groups.test.ts`

- [ ] **Step 1: Write the failing tests**

`src/lib/app/route.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cellHash, parseHash, resolveCellRef } from './route'
import { cellByName, fixtureModel } from '../../test/fixture'

describe('route', () => {
  it('round-trips names with slashes', () => {
    expect(cellHash('prims/cut')).toBe('#/cell/prims%2Fcut')
    expect(parseHash('#/cell/prims%2Fcut')).toBe('prims/cut')
  })
  it('ignores unrelated hashes', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/other')).toBeNull()
  })
  it('resolves by name, full hash, or hash prefix', () => {
    const m = fixtureModel()
    const c = cellByName('plain_stream_file')
    expect(resolveCellRef(m, 'plain_stream_file')).toBe(c)
    expect(resolveCellRef(m, c.hash!)).toBe(c)
    expect(resolveCellRef(m, c.hash!.slice(0, 10))).toBe(c)
    expect(resolveCellRef(m, 'abc')).toBeNull()
  })
})
```

`src/lib/app/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { linearTypes, opCounts, signatureBadge, trunc } from './format'
import { cellByName } from '../../test/fixture'

describe('format', () => {
  it('signatureBadge', () => {
    expect(signatureBadge('verified (ml-dsa-87)')).toEqual({ tone: 'ok', text: 'SIG ML-DSA-87 VERIFIED' })
    expect(signatureBadge('unsigned')).toEqual({ tone: 'muted', text: 'UNSIGNED' })
    expect(signatureBadge('invalid signature (treated as unsigned)')).toEqual({ tone: 'danger', text: 'SIGNATURE INVALID' })
    expect(signatureBadge('signature present, not verified (treated as unsigned)')).toEqual({ tone: 'danger', text: 'SIGNATURE UNVERIFIED' })
    expect(signatureBadge(undefined)).toEqual({ tone: 'muted', text: 'NO BUNDLE' })
  })
  it('opCounts', () => {
    expect(opCounts(cellByName('plain_stream_file'))).toMatchObject({ theta: 1, gamma: 0, bedrock: 2 })
  })
  it('linearTypes lists linear inputs of the body region', () => {
    expect(linearTypes(cellByName('plain_stream_file'))).toEqual(['(cap file)', '(cap conn)'])
  })
  it('trunc', () => {
    expect(trunc('abcdef', 4)).toBe('abc…')
    expect(trunc('abc', 4)).toBe('abc')
  })
})
```

`src/lib/app/index-groups.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { groupIndex } from './index-groups'
import { fixtureModel } from '../../test/fixture'

describe('groupIndex', () => {
  it('builds roots, local cells, sealed packages and bedrock families', () => {
    const g = groupIndex(fixtureModel(), '')
    expect(g.roots.map((r) => r.name)).toEqual(['serve_http', 'serve_https'])
    expect(g.sealed.map((p) => p.key)).toEqual(['binaric-http@2', 'binaric-primitives-pure@1'])
    expect(g.bedrock).toHaveLength(10)
    expect(g.counts).toEqual({ roots: 2, local: 32, sealed: 12, bedrock: 28 })
  })
  it('filters by substring, case-insensitive', () => {
    const g = groupIndex(fixtureModel(), 'STREAM')
    const names = [...g.roots, ...g.local].map((r) => r.name).sort()
    expect(names).toEqual(['plain_stream_file', 'tls_stream_file'])
    expect(g.sealed).toEqual([])
  })
  it('hints show out-degree and loops', () => {
    const g = groupIndex(fixtureModel(), 'plain_stream_file')
    expect(g.local[0].hint).toBe('θ')
    const h = groupIndex(fixtureModel(), 'plain_send_file').local[0].hint
    expect(h).toBe('8→')
  })
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npx vitest run src/lib/app/`
Expected: FAIL (modules missing).

- [ ] **Step 3: Write `src/lib/app/route.ts`**

```ts
import type { Cell, GraphModel } from '../graph/model'

export function cellHash(ref: string): string {
  return `#/cell/${encodeURIComponent(ref)}`
}

export function parseHash(hash: string): string | null {
  const m = /^#\/cell\/(.+)$/.exec(hash)
  return m ? decodeURIComponent(m[1]) : null
}

export function resolveCellRef(model: GraphModel, ref: string): Cell | null {
  return (
    model.byName.get(ref) ??
    model.byId.get(ref) ??
    (ref.length >= 6 ? model.cells.find((c) => c.hash?.startsWith(ref)) : undefined) ??
    null
  )
}
```

- [ ] **Step 4: Write `src/lib/app/format.ts`**

```ts
import type { Cell } from '../graph/model'

export type Tone = 'ok' | 'muted' | 'danger'

export function signatureBadge(status: string | undefined): { tone: Tone; text: string } {
  if (status === undefined) return { tone: 'muted', text: 'NO BUNDLE' }
  const verified = /^verified \(([^)]*)\)/.exec(status)
  if (verified) return { tone: 'ok', text: `SIG ${verified[1].toUpperCase()} VERIFIED` }
  if (status === 'unsigned') return { tone: 'muted', text: 'UNSIGNED' }
  if (status.startsWith('invalid')) return { tone: 'danger', text: 'SIGNATURE INVALID' }
  return { tone: 'danger', text: 'SIGNATURE UNVERIFIED' }
}

export interface OpCounts { theta: number; gamma: number; match: number; par: number; bedrock: number; call: number; total: number }

export function opCounts(cell: Cell): OpCounts {
  const c: OpCounts = { theta: 0, gamma: 0, match: 0, par: 0, bedrock: 0, call: 0, total: 0 }
  for (const r of cell.raw.regions) {
    for (const n of r.nodes) {
      c.total++
      if (n.kind === 'theta') c.theta++
      else if (n.kind === 'gamma') c.gamma++
      else if (n.kind === 'match') c.match++
      else if (n.kind === 'par') c.par++
      else if (n.kind === 'bedrock') c.bedrock++
      else if (n.kind === 'call' || n.kind === 'spawn') c.call++
    }
  }
  return c
}

export function linearTypes(cell: Cell): string[] {
  const body = cell.raw.regions.find((r) => r.id === cell.raw.body_region)
  return [...new Set((body?.args ?? []).filter((p) => p.is_linear).map((p) => p.type))]
}

export function trunc(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
```

- [ ] **Step 5: Write `src/lib/app/index-groups.ts`**

```ts
import type { BedrockRef, Cell, GraphModel } from '../graph/model'

export interface IndexRow { id: string; name: string; hint: string; tier: Cell['tier'] }
export interface IndexGroups {
  roots: IndexRow[]
  local: IndexRow[]
  sealed: { key: string; rows: IndexRow[] }[]
  bedrock: { family: string; refs: BedrockRef[] }[]
  counts: { roots: number; local: number; sealed: number; bedrock: number }
}

function hint(c: Cell): string {
  if (c.isRoot) return c.raw.declared_effect_names.join(' ')
  const parts: string[] = []
  if (c.callees.length) parts.push(`${c.callees.length}→`)
  if (c.hasLoop) parts.push('θ')
  return parts.join(' ')
}

const row = (c: Cell): IndexRow => ({ id: c.id, name: c.name, hint: hint(c), tier: c.tier })
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

export function groupIndex(model: GraphModel, query: string): IndexGroups {
  const q = query.trim().toLowerCase()
  const hit = (s: string) => q === '' || s.toLowerCase().includes(q)
  const cells = model.cells.filter((c) => hit(c.name))

  const roots = cells.filter((c) => c.isRoot).map(row)
  const local = cells.filter((c) => !c.isRoot && c.tier === 'local').sort(byName).map(row)
  const sealed = [...model.packages.entries()]
    .map(([key, list]) => ({ key, rows: list.filter((c) => hit(c.name)).sort(byName).map(row) }))
    .filter((p) => p.rows.length)
    .sort((a, b) => a.key.localeCompare(b.key))
  const bedrock = [...model.bedrockFamilies.entries()]
    .map(([family, refs]) => ({ family, refs: refs.filter((r) => hit(r.baseId)) }))
    .filter((f) => f.refs.length)

  const all = model.cells
  return {
    roots, local, sealed, bedrock,
    counts: {
      roots: all.filter((c) => c.isRoot).length,
      local: all.filter((c) => !c.isRoot && c.tier === 'local').length,
      sealed: all.filter((c) => c.tier === 'sealed').length,
      bedrock: [...model.bedrockFamilies.values()].reduce((n, r) => n + r.length, 0),
    },
  }
}
```

- [ ] **Step 6: Write `src/lib/app/state.svelte.ts`** (no unit test; covered by the component tests in Tasks 9–11)

```ts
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
  }

  go(cellId: string) {
    const c = this.model?.byId.get(cellId)
    if (!c) return
    const next = cellHash(c.name)
    if (location.hash === next) this.syncFromHash()
    else location.hash = next
  }

  toggleTheme() {
    this.theme = this.theme === 'astrogation' ? 'phosphor' : 'astrogation'
    document.documentElement.dataset.theme = this.theme
  }
}

export const app = new AppState()
```

- [ ] **Step 7: Run all tests and confirm they pass**

Run: `npx vitest run`
Expected: all passed.

- [ ] **Step 8: Commit**

```bash
git add src/lib/app/
git commit -m "feat(app): hash routing, formatting helpers, cell index grouping, runes store"
```

---

### Task 8: App shell, top bar, status bar, loader

**Files:**
- Create: `src/lib/ui/TopBar.svelte`, `src/lib/ui/StatusBar.svelte`, `src/lib/ui/icons/Lock.svelte`
- Create (placeholders, replaced in Tasks 9–11): `src/lib/ui/CellIndex.svelte`, `src/lib/ui/Stage.svelte`, `src/lib/ui/Inspector.svelte`
- Modify: `src/App.svelte` (replace)

- [ ] **Step 1: Write `src/lib/ui/icons/Lock.svelte`**

```svelte
<script lang="ts">
  let { size = 12 }: { size?: number } = $props()
</script>

<svg class="lock" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
  <rect x="2" y="5.5" width="8" height="6" rx="1" fill="currentColor" />
  <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.4" />
</svg>

<style>
  .lock { flex: none; vertical-align: -1px; }
</style>
```

- [ ] **Step 2: Write placeholders** (each file is a single line, replaced later)

`src/lib/ui/CellIndex.svelte`: `<nav class="label">cells</nav>`
`src/lib/ui/Stage.svelte`: `<section class="label">stage</section>`
`src/lib/ui/Inspector.svelte`: `<aside class="label">inspector</aside>`

- [ ] **Step 3: Write `src/lib/ui/TopBar.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { rootPath } from '../graph/neighborhood'
  import { signatureBadge } from '../app/format'

  let { onOpen }: { onOpen: (f: File) => void } = $props()
  let input: HTMLInputElement

  const trail = $derived(app.model && app.focusId ? rootPath(app.model, app.focusId) : [])
  // Collapse long trails: first, …, last two.
  const crumbs = $derived(trail.length > 4 ? [trail[0], null, ...trail.slice(-2)] : trail)
  const sig = $derived(signatureBadge(app.model?.doc.bundle?.signature_status))
  const counts = $derived(
    app.model ? `${app.model.cells.length} CELLS · ${app.model.cells.filter((c) => c.tier === 'sealed').length} SEALED` : '',
  )
</script>

<header class="top">
  <div class="logo">
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <polygon points="17.8,14.5 10,19 2.2,14.5 2.2,5.5 10,1 17.8,5.5" />
      <circle cx="10" cy="10" r="2.4" />
    </svg>
    Binaric <span>Topos</span>
  </div>
  <nav class="crumbs mono" aria-label="Call path">
    <span class="src">{app.sourceLabel}</span>
    {#each crumbs as c, i (c?.id ?? `gap${i}`)}
      <span class="sep" aria-hidden="true">›</span>
      {#if c === null}
        <span class="gap">…</span>
      {:else if c.id === app.focusId}
        <span class="on" aria-current="page">{c.name}</span>
      {:else}
        <button onclick={() => app.go(c.id)}>{c.name}</button>
      {/if}
    {/each}
  </nav>
  <span class="grow"></span>
  <span class="chip {sig.tone}">{sig.tone === 'ok' ? '● ' : ''}{sig.text}</span>
  {#if counts}<span class="chip">{counts}</span>{/if}
  <button class="chip open" onclick={() => input.click()}>OPEN GRAPH</button>
  <input
    bind:this={input}
    type="file"
    accept=".json,application/json"
    hidden
    onchange={(e) => {
      const f = (e.currentTarget as HTMLInputElement).files?.[0]
      if (f) onOpen(f)
    }}
  />
</header>

<style>
  .top {
    grid-column: 1 / -1;
    display: flex; align-items: center; gap: var(--tp-space-5);
    padding: 0 var(--tp-space-5);
    background: var(--tp-bar);
    border-bottom: var(--tp-line) solid var(--tp-divider);
    white-space: nowrap; overflow: hidden;
  }
  .logo { display: flex; align-items: center; gap: var(--tp-space-3); font-weight: 600; letter-spacing: .04em; }
  .logo span { color: var(--tp-text-muted); font-weight: 400; }
  .logo polygon { fill: none; stroke: var(--tp-focus); stroke-width: 1.6; }
  .logo circle { fill: var(--tp-focus); }
  .crumbs { display: flex; align-items: center; gap: var(--tp-space-3); font-size: var(--tp-fs-sm); color: var(--tp-text-muted); min-width: 0; overflow: hidden; }
  .crumbs button:hover { color: var(--tp-text); }
  .on { color: var(--tp-on-focus); background: var(--tp-focus); padding: 3px 8px; border-radius: var(--tp-radius); }
  .grow { flex: 1; }
  .chip {
    font: var(--tp-fs-xs) var(--tp-font-mono); letter-spacing: .06em;
    padding: 3px 8px; border: var(--tp-line) solid var(--tp-control-border);
    border-radius: var(--tp-radius); color: var(--tp-text-2);
  }
  .chip.ok { color: var(--tp-ok); border-color: var(--tp-ok); }
  .chip.danger { color: var(--tp-danger); border-color: var(--tp-danger); }
  .chip.muted { color: var(--tp-text-muted); }
  .open:hover { color: var(--tp-text); border-color: var(--tp-focus); }
</style>
```

- [ ] **Step 4: Write `src/lib/ui/StatusBar.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { opCounts } from '../app/format'

  const counts = $derived(app.focus ? opCounts(app.focus) : null)
  const effects = $derived(app.focus ? app.focus.raw.derived_effect_names.join('·') || 'pure' : '')
  const bundleId = $derived(app.model?.doc.bundle?.bundle_id ?? '')
</script>

<footer class="status mono">
  <span class="mode" title="Editing arrives in the editor phase">READ-ONLY</span>
  <span>schema v{app.model?.doc.schema_version ?? '—'}</span>
  {#if counts}<span>θ {counts.theta} · γ {counts.gamma} · μ {counts.match} · bedrock {counts.bedrock} · ops {counts.total}</span>{/if}
  <span class="grow"></span>
  {#if effects}<span>effects {effects}</span>{/if}
  {#if bundleId}<span title={bundleId}>bundle {bundleId.slice(0, 8)}…{bundleId.slice(-4)}</span>{/if}
  <button class="theme" onclick={() => app.toggleTheme()} aria-label="Toggle theme">THEME {app.theme.toUpperCase()}</button>
</footer>

<style>
  .status {
    grid-column: 1 / -1;
    display: flex; align-items: center; gap: var(--tp-space-6);
    padding: 0 var(--tp-space-5);
    font-size: var(--tp-fs-xs); color: var(--tp-text-muted);
    background: var(--tp-bar); border-top: var(--tp-line) solid var(--tp-divider);
    white-space: nowrap; overflow: hidden;
  }
  .mode { color: var(--tp-bg); background: var(--tp-ok); padding: 2px 8px; border-radius: var(--tp-radius-sm); font-weight: 700; }
  .grow { flex: 1; }
  .theme:hover { color: var(--tp-text); }
</style>
```

- [ ] **Step 5: Replace `src/App.svelte`**

```svelte
<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from './lib/app/state.svelte'
  import TopBar from './lib/ui/TopBar.svelte'
  import CellIndex from './lib/ui/CellIndex.svelte'
  import Stage from './lib/ui/Stage.svelte'
  import Inspector from './lib/ui/Inspector.svelte'
  import StatusBar from './lib/ui/StatusBar.svelte'

  let dragging = $state(false)

  async function loadUrl(url: string) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      app.load(await res.text(), url.split('/').pop() ?? url)
    } catch (e) {
      app.error = `Could not fetch ${url}: ${(e as Error).message}`
    }
  }

  async function loadFile(file: File) {
    app.load(await file.text(), file.name)
  }

  onMount(() => {
    const onHash = () => app.syncFromHash()
    window.addEventListener('hashchange', onHash)
    loadUrl(new URLSearchParams(location.search).get('graph') ?? 'samples/bhttpd.graph.json')
    return () => window.removeEventListener('hashchange', onHash)
  })

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, .cm-editor')) return
    if (e.key === '[') history.back()
    else if (e.key === ']') history.forward()
    else if (e.key === '/') {
      e.preventDefault()
      document.getElementById('cell-search')?.focus()
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    dragging = false
    const f = e.dataTransfer?.files[0]
    if (f) loadFile(f)
  }
</script>

<svelte:window
  onkeydown={onKey}
  ondragover={(e) => { e.preventDefault(); dragging = true }}
  ondragleave={() => (dragging = false)}
  ondrop={onDrop}
/>

<div class="shell" class:dragging>
  <TopBar onOpen={loadFile} />
  {#if app.error}
    <div class="msg error" role="alert"><span class="label">Graph error</span> {app.error}</div>
  {:else if !app.model}
    <div class="msg label">Loading graph…</div>
  {:else}
    <CellIndex />
    <Stage />
    <Inspector />
  {/if}
  <StatusBar />
</div>

<style>
  .shell {
    display: grid;
    height: 100%;
    grid-template-columns: var(--tp-rail-w) minmax(0, 1fr) var(--tp-inspector-w);
    grid-template-rows: var(--tp-topbar-h) minmax(0, 1fr) var(--tp-status-h);
  }
  .msg { grid-column: 1 / -1; display: grid; place-content: center; gap: var(--tp-space-3); text-align: center; }
  .error { color: var(--tp-danger); font-family: var(--tp-font-mono); }
  .dragging { outline: 2px dashed var(--tp-focus); outline-offset: -6px; }
  @media (max-width: 1100px) {
    .shell {
      grid-template-columns: var(--tp-rail-w) minmax(0, 1fr);
      grid-template-rows: var(--tp-topbar-h) minmax(0, 1fr) 45vh var(--tp-status-h);
    }
  }
</style>
```

- [ ] **Step 6: Verify**

Run: `npm run check && npm run build && npx vitest run`
Expected: 0 svelte-check errors, build succeeds, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/App.svelte src/lib/ui/
git commit -m "feat(ui): app shell, top bar with call-path crumbs, status bar with mode badge, graph loader"
```

---

### Task 9: Cell index rail

**Files:**
- Modify: `src/lib/ui/CellIndex.svelte` (replace the placeholder)
- Test: `src/lib/ui/CellIndex.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/ui/CellIndex.test.ts`**

```ts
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
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/lib/ui/CellIndex.test.ts`
Expected: FAIL (the placeholder has no buttons).

- [ ] **Step 3: Replace `src/lib/ui/CellIndex.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { groupIndex, type IndexRow } from '../app/index-groups'
  import Lock from './icons/Lock.svelte'

  let query = $state('')
  let rail: HTMLElement
  const g = $derived(app.model ? groupIndex(app.model, query) : null)

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = [...rail.querySelectorAll<HTMLButtonElement>('button.row')]
    const i = rows.indexOf(document.activeElement as HTMLButtonElement)
    const next = rows[e.key === 'ArrowDown' ? i + 1 : Math.max(0, i - 1)] ?? rows[0]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }
</script>

{#snippet rowButton(r: IndexRow)}
  <li>
    <button
      class="row"
      class:sealed={r.tier === 'sealed'}
      aria-current={r.id === app.focusId ? 'true' : undefined}
      onclick={() => app.go(r.id)}
    >
      {#if r.tier === 'sealed'}<Lock size={11} />{/if}
      <span class="name">{r.name}</span>
      {#if r.hint}<span class="hint">{r.hint}</span>{/if}
    </button>
  </li>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav class="rail" bind:this={rail} onkeydown={onKey} aria-label="Cell index">
  <input id="cell-search" class="search mono" type="search" placeholder="Search cells  /" bind:value={query} />
  {#if g}
    <div class="scroll">
      <h2 class="label">Roots · {g.counts.roots}</h2>
      <ul>{#each g.roots as r (r.id)}{@render rowButton(r)}{/each}</ul>

      <h2 class="label">Cells · {g.counts.local}</h2>
      <ul>{#each g.local as r (r.id)}{@render rowButton(r)}{/each}</ul>

      <h2 class="label">Sealed · {g.counts.sealed}</h2>
      {#each g.sealed as p (p.key)}
        <h3 class="pkg mono">{p.key}</h3>
        <ul>{#each p.rows as r (r.id)}{@render rowButton(r)}{/each}</ul>
      {/each}

      <h2 class="label">Bedrock · {g.counts.bedrock}</h2>
      {#each g.bedrock as f (f.family)}
        <details open={query !== ''}>
          <summary class="pkg mono">{f.family}</summary>
          <ul>
            {#each f.refs as r (r.baseId)}
              <li class="br mono" title="{r.contractId} · {r.capLaw}">
                <span class="name">{r.op}</span><span class="hint">{r.effect}</span>
              </li>
            {/each}
          </ul>
        </details>
      {/each}
    </div>
  {/if}
</nav>

<style>
  .rail {
    display: flex; flex-direction: column; min-height: 0;
    background: var(--tp-panel); border-right: var(--tp-line) solid var(--tp-divider);
  }
  .search {
    margin: var(--tp-space-4) var(--tp-space-3) var(--tp-space-2);
    padding: 6px 8px; font-size: var(--tp-fs-sm);
    background: var(--tp-bg); color: var(--tp-text);
    border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius);
  }
  .search::placeholder { color: var(--tp-text-muted); }
  .scroll { overflow-y: auto; padding: 0 var(--tp-space-3) var(--tp-space-5); }
  h2 { margin: var(--tp-space-4) var(--tp-space-2) var(--tp-space-2); font-weight: 400; }
  .pkg { margin: var(--tp-space-3) var(--tp-space-2) var(--tp-space-1); font-size: var(--tp-fs-xs); font-weight: 400; color: var(--tp-sealed); cursor: default; }
  summary.pkg { color: var(--tp-bedrock); cursor: pointer; }
  ul { list-style: none; margin: 0; padding: 0; }
  .row, .br {
    display: flex; align-items: center; gap: var(--tp-space-2); width: 100%;
    padding: 4px 8px; border-radius: var(--tp-radius);
    font: var(--tp-fs-sm) var(--tp-font-mono); color: var(--tp-text-2); text-align: left;
    white-space: nowrap;
  }
  .row:hover { background: var(--tp-raised); color: var(--tp-text); }
  .row[aria-current='true'] { background: var(--tp-selected); color: var(--tp-focus); box-shadow: inset 2px 0 0 var(--tp-focus); }
  .row.sealed { color: var(--tp-sealed); }
  .br { color: var(--tp-bedrock); }
  .name { overflow: hidden; text-overflow: ellipsis; }
  .hint { margin-left: auto; font-size: var(--tp-fs-xs); color: var(--tp-text-muted); }
</style>
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/ui/CellIndex.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Verify types and commit**

```bash
npm run check
git add src/lib/ui/CellIndex.svelte src/lib/ui/CellIndex.test.ts
git commit -m "feat(ui): cell index rail with roots, cells, sealed packages, bedrock families, search"
```

---

### Task 10: Neighborhood stage (graph)

**Files:**
- Create: `src/lib/ui/graph/HexCell.svelte`, `src/lib/ui/graph/SealedPlate.svelte`, `src/lib/ui/graph/BedrockTab.svelte`
- Modify: `src/lib/ui/Stage.svelte` (replace the placeholder)
- Test: `src/lib/ui/Stage.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/ui/Stage.test.ts`**

```ts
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
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/lib/ui/Stage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write `src/lib/ui/graph/HexCell.svelte`**

```svelte
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'

  let { node, onactivate }: { node: LaidNode; onactivate: (id: string) => void } = $props()

  const r = $derived(node.w / 2)
  const angles = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 3) * i + Math.PI / 6)
  const hex = (rad: number) => angles.map((a) => `${(rad * Math.cos(a)).toFixed(1)},${(rad * Math.sin(a)).toFixed(1)}`).join(' ')

  function activate() {
    if (node.cellId) onactivate(node.cellId)
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      activate()
    }
  }
</script>

<g
  class="node {node.kind}"
  style="transform: translate({node.x}px, {node.y}px)"
  data-key={node.key}
  role="button"
  tabindex="0"
  aria-label="{node.label}, {node.sub}"
  onclick={activate}
  onkeydown={onKey}
>
  <title>{node.title}</title>
  {#if node.isRoot}<polygon class="notch" points={hex(r + 5)} />{/if}
  <polygon class="body" points={hex(r)} />
  <polygon class="inner" points={hex(r * 0.62)} />
  {#each angles as a (a)}
    <line class="spoke" x1="0" y1="0" x2={r * Math.cos(a)} y2={r * Math.sin(a)} />
  {/each}
  <text class="name" y={r + 16} text-anchor="middle">{node.label}</text>
  {#if node.kind === 'focus'}
    <g class="tag" transform="translate(0,{r + 24})">
      <rect x="-44" y="0" width="88" height="18" rx="3" />
      <text y="13" text-anchor="middle">ACTIVE CELL</text>
    </g>
  {:else}
    <text class="sub" y={r + 29} text-anchor="middle">{node.sub}{node.stub ? ` · +${node.stub}` : ''}</text>
  {/if}
</g>

<style>
  .node { cursor: pointer; outline: none; transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-panel); stroke: var(--tp-cell); stroke-width: 1.2; transition: stroke var(--tp-dur-fast); }
  .inner, .spoke { fill: none; stroke: var(--tp-cell); opacity: 0.35; }
  .notch { fill: none; stroke: var(--tp-cell); stroke-dasharray: 3 5; opacity: 0.7; }
  .focus .body { stroke: var(--tp-focus); stroke-width: 1.8; filter: drop-shadow(var(--tp-glow)); }
  .distant .body, .distant .inner, .distant .spoke { stroke: var(--tp-cell-distant); }
  .name { fill: var(--tp-text); font: 11.5px var(--tp-font-mono); }
  .focus .name { font-size: 13px; }
  .distant .name { fill: var(--tp-text-muted); }
  .sub { fill: var(--tp-text-muted); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .tag rect { fill: var(--tp-panel); stroke: var(--tp-focus); }
  .tag text { fill: var(--tp-focus); font: 9.5px var(--tp-font-mono); letter-spacing: 1px; }
  .node:hover .body, .node:focus-visible .body { stroke: var(--tp-focus); stroke-width: 2.5; }
  /* Phosphor: focus is shown by inverted fill (MASTER.md §8). */
  :global([data-theme='phosphor']) .focus .body { fill: var(--tp-focus); }
  :global([data-theme='phosphor']) .focus .inner,
  :global([data-theme='phosphor']) .focus .spoke { stroke: var(--tp-on-focus); }
</style>
```

- [ ] **Step 4: Write `src/lib/ui/graph/SealedPlate.svelte`**

```svelte
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'
  import { trunc } from '../../app/format'

  let { node, onactivate }: { node: LaidNode; onactivate: (id: string) => void } = $props()

  const x0 = $derived(-node.w / 2)
  const y0 = $derived(-node.h / 2)

  function activate() {
    if (node.cellId) onactivate(node.cellId)
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      activate()
    }
  }
</script>

<g
  class="node plate"
  class:compact={node.compact}
  style="transform: translate({node.x}px, {node.y}px)"
  data-key={node.key}
  role="button"
  tabindex="0"
  aria-label="{node.label}, sealed, {node.sub}"
  onclick={activate}
  onkeydown={onKey}
>
  <title>{node.title}</title>
  <rect class="body" x={x0} y={y0} width={node.w} height={node.h} rx="6" />
  <rect class="hatch" x={x0} y={y0} width={node.w} height={node.h} rx="6" fill="url(#tp-hatch)" />
  <rect class="double" x={x0 + 3} y={y0 + 3} width={node.w - 6} height={node.h - 6} rx="4" />
  <g class="lock" transform="translate({x0 + 9},{node.compact ? -8 : y0 + 10}) scale(1.3)">
    <rect x="2" y="5.5" width="8" height="6" rx="1" />
    <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" />
  </g>
  {#if node.compact}
    <text class="name" x={x0 + 28} y="-1">{trunc(node.label, 11)}</text>
    <text class="badge-text" x={x0 + 28} y="12">SEALED</text>
  {:else}
    <text class="name" x={x0 + 28} y={y0 + 20}>{trunc(node.label, 11)}</text>
    <text class="sub" x={x0 + 28} y={y0 + 34}>{trunc(node.sub, 14)}</text>
    <g class="badge" transform="translate({x0 + 28},{y0 + 42})">
      <rect width="52" height="15" rx="2" />
      <text x="26" y="11" text-anchor="middle">SEALED</text>
    </g>
  {/if}
</g>

<style>
  .node { cursor: pointer; outline: none; transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-sealed-plate-0); stroke: var(--tp-sealed-strong); stroke-opacity: 0.55; }
  .hatch, .double { opacity: 0; pointer-events: none; }
  .double { fill: none; stroke: var(--tp-sealed-strong); }
  .lock rect { fill: var(--tp-sealed); }
  .lock path { fill: none; stroke: var(--tp-sealed); stroke-width: 1.4; }
  .name { fill: var(--tp-text); font: 11.5px var(--tp-font-mono); }
  .sub { fill: var(--tp-text-muted); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .badge rect { fill: none; stroke: var(--tp-sealed-strong); }
  .badge text, .badge-text { fill: var(--tp-sealed); font: 9px var(--tp-font-mono); letter-spacing: 1px; }
  .node:hover .body, .node:focus-visible .body { stroke: var(--tp-focus); stroke-opacity: 1; stroke-width: 2; }
  /* Phosphor: sealed = hatched fill + double border (MASTER.md §8). */
  :global([data-theme='phosphor']) .hatch, :global([data-theme='phosphor']) .double { opacity: 1; }
</style>
```

- [ ] **Step 5: Write `src/lib/ui/graph/BedrockTab.svelte`**

```svelte
<script lang="ts">
  import type { LaidNode } from '../../stage/layout'
  import { trunc } from '../../app/format'

  let { node }: { node: LaidNode } = $props()

  const pts = $derived.by(() => {
    const l = -node.w / 2, r = node.w / 2, t = -node.h / 2, b = node.h / 2
    return `${l + 8},${t} ${r},${t} ${r},${b} ${l + 8},${b} ${l},0`
  })
</script>

<g class="tab" style="transform: translate({node.x}px, {node.y}px)" data-key={node.key} role="img" aria-label="{node.label}, {node.sub}">
  <title>{node.title}</title>
  <polygon class="body" points={pts} />
  <text class="name" x={-node.w / 2 + 12} y="-1">{trunc(node.label, 12)}</text>
  <text class="sub" x={-node.w / 2 + 12} y="10">{node.sub}</text>
</g>

<style>
  .tab { transition: transform var(--tp-dur-refocus) var(--tp-ease); }
  .body { fill: var(--tp-panel); stroke: var(--tp-bedrock); stroke-opacity: 0.6; }
  .name { fill: var(--tp-bedrock); font: 10.5px var(--tp-font-mono); }
  .sub { fill: var(--tp-text-muted); font: 8.5px var(--tp-font-mono); letter-spacing: 0.5px; }
</style>
```

- [ ] **Step 6: Replace `src/lib/ui/Stage.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import { neighborhood } from '../graph/neighborhood'
  import { layoutHood } from '../stage/layout'
  import { nearestInDirection, type Dir } from '../stage/nav'
  import HexCell from './graph/HexCell.svelte'
  import SealedPlate from './graph/SealedPlate.svelte'
  import BedrockTab from './graph/BedrockTab.svelte'

  let width = $state(620)
  let height = $state(620)
  let svg: SVGSVGElement | undefined = $state()

  const hood = $derived(app.model && app.focusId ? neighborhood(app.model, app.focusId, app.hops) : null)
  const lay = $derived(hood ? layoutHood(hood, width, height) : null)
  const focusNode = $derived(lay?.nodes.find((n) => n.kind === 'focus'))
  const ticks = Array.from({ length: 24 }, (_, i) => (i * 15 * Math.PI) / 180)
  const go = (id: string) => app.go(id)

  const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      history.back()
      return
    }
    const dir = DIRS[e.key]
    if (!dir || !lay || !svg) return
    const current = (document.activeElement as Element | null)?.closest('[data-key]')?.getAttribute('data-key')
    const focusable = lay.nodes.filter((n) => n.cellId)
    const next = current ? nearestInDirection(focusable, current, dir) : focusNode?.key
    if (!next) return
    e.preventDefault()
    svg.querySelector<SVGGElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
  }
</script>

<section class="stage" bind:clientWidth={width} bind:clientHeight={height} aria-label="Neighborhood graph">
  <header class="ghead label">
    Neighborhood · <b>{app.hops}-hop</b> · centered on {hood?.focus.name}
    <button class="hops" aria-pressed={app.hops === 2} onclick={() => (app.hops = app.hops === 2 ? 1 : 2)}>
      {app.hops === 2 ? 'Show 1-hop' : 'Show 2-hop'}
    </button>
  </header>

  {#if lay}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <svg bind:this={svg} width={lay.width} height={lay.height} role="group" aria-label="Cells around {hood?.focus.name}" onkeydown={onKey}>
      <defs>
        <pattern id="tp-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line class="hatch-line" x1="0" y1="0" x2="0" y2="6" />
        </pattern>
        {#each ['call', 'sealed', 'bedrock'] as k (k)}
          <marker id="tp-arrow-{k}" class="arrow {k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" />
          </marker>
        {/each}
      </defs>

      {#if focusNode}
        <g class="rings" style="transform: translate({focusNode.x}px, {focusNode.y}px)">
          <circle r="95" />
          <circle r="190" class="dash" />
          <circle r="285" class="dash" />
          {#each ticks as a, i (i)}
            <line x1={285 * Math.cos(a)} y1={285 * Math.sin(a)} x2={(i % 3 ? 291 : 298) * Math.cos(a)} y2={(i % 3 ? 291 : 298) * Math.sin(a)} />
          {/each}
          <text x="98" y="-6">1-hop</text>
          <text x="193" y="-6">2-hop</text>
        </g>
      {/if}

      {#each lay.edges as e (e.key)}
        <path class="edge {e.kind}" d={e.d} marker-end={e.kind === 'distant' ? undefined : `url(#tp-arrow-${e.kind})`} />
      {/each}

      {#each lay.nodes as n (n.key)}
        {#if n.kind === 'sealed'}
          <SealedPlate node={n} onactivate={go} />
        {:else if n.kind === 'bedrock'}
          <BedrockTab node={n} />
        {:else}
          <HexCell node={n} onactivate={go} />
        {/if}
      {/each}

      {#each lay.overflow as o (o.column)}
        <text class="more" x={o.column === 'right' ? lay.width - 12 : o.x} y={o.y} text-anchor={o.column === 'right' ? 'end' : 'middle'}>+{o.count} more</text>
      {/each}
    </svg>
  {/if}

  <div class="legend mono" aria-hidden="true">
    <span><i class="call"></i>call</span>
    <span><i class="sealed"></i>sealed cell</span>
    <span><i class="bedrock"></i>runtime</span>
    <span class="cell">⬡ your cell</span>
  </div>
</section>

<style>
  .stage { position: relative; min-width: 0; min-height: 0; overflow: hidden; background: var(--tp-stage-bg); }
  svg { position: absolute; inset: 0; display: block; }
  .ghead { position: absolute; left: var(--tp-space-5); top: var(--tp-space-4); z-index: 1; display: flex; gap: var(--tp-space-3); align-items: center; }
  .ghead b { color: var(--tp-focus); font-weight: 600; }
  .hops { margin-left: var(--tp-space-4); padding: 2px 8px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius); color: var(--tp-text-2); letter-spacing: inherit; text-transform: inherit; }
  .hops:hover { color: var(--tp-text); border-color: var(--tp-focus); }
  .rings circle { fill: none; stroke: var(--tp-ring); }
  .rings circle.dash { stroke-dasharray: 2 5; }
  .rings line { stroke: var(--tp-ring); }
  .rings text { fill: var(--tp-decor); font: var(--tp-fs-2xs) var(--tp-font-mono); }
  .edge { fill: none; stroke-width: var(--tp-edge-call-w); }
  .edge.call { stroke: var(--tp-call); }
  .edge.sealed { stroke: var(--tp-sealed); stroke-dasharray: var(--tp-edge-seal-dash); }
  .edge.bedrock { stroke: var(--tp-bedrock); stroke-dasharray: 1 3; }
  .edge.distant { stroke: var(--tp-cell-distant); }
  .arrow.call path { fill: var(--tp-call); }
  .arrow.sealed path { fill: var(--tp-sealed); }
  .arrow.bedrock path { fill: var(--tp-bedrock); }
  .hatch-line { stroke: var(--tp-sealed-strong); stroke-width: 2; opacity: 0.5; }
  .more { fill: var(--tp-text-muted); font: var(--tp-fs-xs) var(--tp-font-mono); }
  .legend {
    position: absolute; left: var(--tp-space-5); bottom: var(--tp-space-4);
    display: grid; grid-template-columns: auto auto; gap: 4px 18px; padding: 8px 12px;
    font-size: var(--tp-fs-xs); color: var(--tp-text-2);
    background: var(--tp-panel); border: var(--tp-line) solid var(--tp-divider); border-radius: var(--tp-radius);
  }
  .legend i { display: inline-block; width: 22px; vertical-align: middle; margin-right: 6px; border-top: 1.5px solid; }
  .legend i.call { border-color: var(--tp-call); }
  .legend i.sealed { border-top-style: dashed; border-color: var(--tp-sealed); }
  .legend i.bedrock { border-top-style: dotted; border-color: var(--tp-bedrock); }
  .legend .cell { color: var(--tp-cell); }
</style>
```

- [ ] **Step 7: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/ui/Stage.test.ts`
Expected: 2 passed. (jsdom reports 0×0 for `bind:clientWidth`; the layout still produces nodes.)

- [ ] **Step 8: Verify and commit**

```bash
npm run check && npx vitest run
git add src/lib/ui/Stage.svelte src/lib/ui/Stage.test.ts src/lib/ui/graph/
git commit -m "feat(ui): neighborhood stage with hex cells, sealed plates, bedrock tabs, conduits, keyboard nav"
```

---

### Task 11: Inspector (readout via CodeMirror, raw s-expr, ports, regions)

**Files:**
- Create: `src/lib/readout/sexpr-lang.ts`, `src/lib/readout/decorations.ts`, `src/lib/ui/Readout.svelte`, `src/lib/ui/PortsTab.svelte`, `src/lib/ui/RegionsTab.svelte`
- Modify: `src/lib/ui/Inspector.svelte` (replace the placeholder)
- Test: `src/lib/ui/Inspector.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/ui/Inspector.test.ts`**

```ts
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
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/lib/ui/Inspector.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write `src/lib/readout/sexpr-lang.ts`**

```ts
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const KEYWORDS = new Set([
  'program', 'const', 'prim', 'bedrock', 'periph', 'typed', 'call', 'spawn', 'gamma', 'theta',
  'match', 'inject', 'par', 'seq', 'if', 'select', 'results', 'branch', 'arm', 'hole',
])
const LINEAR = new Set(['cap', 'buf'])

interface S { bracket: number }

/** Minimal tokenizer for the Binaric s-expr projection. Display only, not a parser. */
export const sexprLanguage = StreamLanguage.define<S>({
  name: 'binaric-sexpr',
  startState: () => ({ bracket: 0 }),
  token(stream, state) {
    if (stream.eatSpace()) return null
    if (stream.peek() === ';') { stream.skipToEnd(); return 'comment' }
    if (stream.match(/^#x"[^"]*"/)) return 'string'
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string'
    if (stream.match('[')) { state.bracket++; return null }
    if (stream.match(']')) { state.bracket = Math.max(0, state.bracket - 1); return null }
    if (stream.match(/^%[\w.]+/)) return 'variableName'
    if (stream.match(/^[@#][\w/.\-]+/)) return 'link'
    if (stream.match(/^\?\w+/)) return 'invalid'
    if (stream.match(/^-?\d+\b/)) return 'number'
    if (stream.match(/^->/)) return 'operator'
    const w = stream.match(/^[A-Za-z_][\w/.\-]*/) as RegExpMatchArray | null
    if (w) {
      if (state.bracket > 0) return 'atom'
      if (w[0] === 'true' || w[0] === 'false') return 'bool'
      if (KEYWORDS.has(w[0])) return 'keyword'
      if (LINEAR.has(w[0])) return 'typeName'
      return null
    }
    stream.next()
    return null
  },
})

export const sexprHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.keyword, color: 'var(--tp-sx-keyword)' },
    { tag: t.comment, color: 'var(--tp-sx-comment)' },
    { tag: t.string, color: 'var(--tp-sx-string)' },
    { tag: t.variableName, color: 'var(--tp-sx-var)' },
    { tag: t.number, color: 'var(--tp-sx-number)' },
    { tag: t.bool, color: 'var(--tp-sx-number)' },
    { tag: t.typeName, color: 'var(--tp-sx-cap)', textDecoration: 'underline dotted', textUnderlineOffset: '3px' },
    { tag: t.atom, color: 'var(--tp-sx-effect)' },
    { tag: t.link, color: 'var(--tp-focus)' },
    { tag: t.invalid, color: 'var(--tp-hole)', outline: '1px dashed var(--tp-hole)' },
  ]),
)
```

- [ ] **Step 4: Write `src/lib/readout/decorations.ts`**

```ts
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view'
import { StateField, type Extension, type Range } from '@codemirror/state'
import type { LineNote, Readout, RegionBand } from './readout'

const LOCK_SVG =
  '<svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5.5" width="8" height="6" rx="1" fill="currentColor"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'

class NoteWidget extends WidgetType {
  constructor(readonly note: LineNote) { super() }
  eq(other: NoteWidget) { return other.note.text === this.note.text && other.note.kind === this.note.kind }
  toDOM() {
    const el = document.createElement('span')
    el.className = `tp-note tp-note-${this.note.kind}`
    el.append('  ↳ ')
    if (this.note.kind === 'sealed-call') {
      const icon = document.createElement('span')
      icon.innerHTML = LOCK_SVG // static markup, no data interpolated
      el.append(icon, ' ')
    }
    const text = document.createElement('span')
    text.textContent = this.note.text
    el.append(text)
    return el
  }
  ignoreEvent() { return false }
}

export function readoutDecorations(r: Readout, onNavigate: (cellId: string) => void): Extension {
  const field = StateField.define<DecorationSet>({
    create(state) {
      const doc = state.doc
      const out: Range<Decoration>[] = []
      // Deepest band wins per line.
      const lineBand = new Map<number, RegionBand>()
      for (const b of r.bands) {
        for (let ln = b.fromLine; ln <= Math.min(b.toLine, doc.lines); ln++) {
          const prev = lineBand.get(ln)
          if (!prev || prev.depth <= b.depth) lineBand.set(ln, b)
        }
      }
      for (const [ln, b] of lineBand) {
        out.push(
          Decoration.line({
            class: ln === b.fromLine ? 'tp-band tp-band-head' : 'tp-band',
            attributes: { 'data-glyph': b.glyph, style: `--tp-depth:${b.depth}` },
          }).range(doc.line(ln).from),
        )
      }
      for (const n of r.notes) {
        if (n.line < 1 || n.line > doc.lines) continue
        out.push(Decoration.widget({ widget: new NoteWidget(n), side: 1 }).range(doc.line(n.line).to))
      }
      for (const l of r.links) {
        if (l.to > doc.length) continue
        out.push(
          Decoration.mark({
            class: l.sealed ? 'tp-link tp-link-sealed' : 'tp-link',
            attributes: { 'data-target': l.targetId, title: 'Open cell' },
          }).range(l.from, l.to),
        )
      }
      return Decoration.set(out, true)
    },
    update: (v) => v,
    provide: (f) => EditorView.decorations.from(f),
  })
  return [
    field,
    EditorView.domEventHandlers({
      click(e) {
        const el = (e.target as HTMLElement).closest('[data-target]')
        if (!el) return false
        onNavigate(el.getAttribute('data-target')!)
        return true
      },
    }),
  ]
}
```

- [ ] **Step 5: Write `src/lib/ui/Readout.svelte`**

```svelte
<script lang="ts">
  import { EditorView, lineNumbers } from '@codemirror/view'
  import { EditorState } from '@codemirror/state'
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import { buildReadout } from '../readout/readout'
  import { sexprHighlight, sexprLanguage } from '../readout/sexpr-lang'
  import { readoutDecorations } from '../readout/decorations'

  let { cell, decorated }: { cell: Cell; decorated: boolean } = $props()
  let host: HTMLDivElement
  let view: EditorView | null = null

  function makeState(c: Cell, deco: boolean) {
    const extensions = [
      lineNumbers(),
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      sexprLanguage,
      sexprHighlight,
    ]
    if (deco && app.model) extensions.push(readoutDecorations(buildReadout(c, app.model), (id) => app.go(id)))
    return EditorState.create({ doc: c.raw.sexpr, extensions })
  }

  $effect(() => {
    view = new EditorView({ parent: host })
    return () => {
      view?.destroy()
      view = null
    }
  })

  $effect(() => {
    view?.setState(makeState(cell, decorated))
  })

  $effect(() => {
    const ln = app.revealLine
    if (!view || ln === null) return
    const line = view.state.doc.line(Math.min(Math.max(1, ln), view.state.doc.lines))
    view.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'start' }) })
    app.revealLine = null
  })
</script>

<div class="readout" bind:this={host}></div>

<style>
  .readout { flex: 1; min-height: 0; overflow: hidden; }
  .readout :global(.cm-editor) { height: 100%; background: transparent; color: var(--tp-sx-text); font-size: var(--tp-fs-sm); }
  .readout :global(.cm-editor.cm-focused) { outline: none; }
  .readout :global(.cm-scroller) { font-family: var(--tp-font-mono); line-height: var(--tp-lh-code); }
  .readout :global(.cm-gutters) { background: transparent; border: 0; color: var(--tp-text-muted); }
  .readout :global(.cm-line) { position: relative; }
  .readout :global(.tp-band) { background: var(--tp-sx-region-band); box-shadow: inset 2px 0 0 var(--tp-sx-region-rule); }
  .readout :global(.tp-band-head::after) {
    content: attr(data-glyph); position: absolute; right: 8px; top: 0;
    color: var(--tp-sx-region-rule); font-weight: 700;
  }
  .readout :global(.tp-note) { color: var(--tp-text-muted); }
  .readout :global(.tp-note-bedrock) { color: var(--tp-bedrock); }
  .readout :global(.tp-note-sealed-call) { color: var(--tp-sealed); }
  .readout :global(.tp-note-loop) { color: var(--tp-focus); }
  .readout :global(.tp-link) { color: var(--tp-focus); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .readout :global(.tp-link-sealed) { color: var(--tp-sealed); }
</style>
```

- [ ] **Step 6: Write `src/lib/ui/PortsTab.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import type { PortJson } from '../graph/schema'

  let { cell }: { cell: Cell } = $props()

  const body = $derived(cell.raw.regions.find((r) => r.id === cell.raw.body_region))
  const portName = (p: PortJson, i: number) => p.name ?? cell.raw.var_names?.region_args?.[`${cell.raw.body_region}:${i}`] ?? `#${i}`
  const cellsOf = (ids: string[]) => ids.map((id) => app.model!.byId.get(id)!)
</script>

{#snippet portRow(p: PortJson, name: string)}
  <li><span class="pname">{name}</span> <span class="ptype" class:linear={p.is_linear}>{p.type}</span></li>
{/snippet}

<div class="ports mono">
  <h3 class="label">In</h3>
  <ul>{#each body?.args ?? [] as p, i (i)}{@render portRow(p, portName(p, i))}{/each}</ul>
  <h3 class="label">Out</h3>
  <ul>{#each body?.results ?? [] as p, i (i)}{@render portRow(p, `→ ${i}`)}{/each}</ul>

  <h3 class="label">Called by · {cell.callers.length}</h3>
  <ul>{#each cellsOf(cell.callers) as c (c.id)}<li><button onclick={() => app.go(c.id)}>{c.name}</button></li>{/each}</ul>
  <h3 class="label">Calls · {cell.callees.length}</h3>
  <ul>
    {#each cellsOf(cell.callees) as c (c.id)}
      <li><button class:sealed={c.tier === 'sealed'} onclick={() => app.go(c.id)}>{c.name}</button>{#if c.tier === 'sealed'} <span class="tag">SEALED</span>{/if}</li>
    {/each}
  </ul>
  <h3 class="label">Runtime · {cell.bedrock.length}</h3>
  <ul>{#each cell.bedrock as r (r.baseId)}<li class="br"><span>{r.baseId}</span> <span class="ptype">{r.capLaw}</span></li>{/each}</ul>
</div>

<style>
  .ports { padding: var(--tp-space-3) var(--tp-space-5); overflow-y: auto; font-size: var(--tp-fs-sm); }
  h3 { margin: var(--tp-space-4) 0 var(--tp-space-2); font-weight: 400; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .pname { color: var(--tp-text); }
  .ptype { color: var(--tp-text-muted); }
  .linear { color: var(--tp-linear); text-decoration: underline dotted; text-underline-offset: 3px; }
  button { color: var(--tp-focus); }
  button:hover { text-decoration: underline; }
  button.sealed { color: var(--tp-sealed); }
  .tag { color: var(--tp-sealed); font-size: var(--tp-fs-2xs); letter-spacing: 1px; }
  .br { color: var(--tp-bedrock); }
</style>
```

- [ ] **Step 7: Write `src/lib/ui/RegionsTab.svelte`**

```svelte
<script lang="ts">
  import { app } from '../app/state.svelte'
  import type { Cell } from '../graph/model'
  import { buildReadout } from '../readout/readout'

  let { cell }: { cell: Cell } = $props()

  const bands = $derived(app.model ? buildReadout(cell, app.model).bands : [])
  const body = $derived(cell.raw.regions.find((r) => r.role === 'body'))

  function reveal(line: number) {
    app.revealLine = line
    app.inspectorTab = 'readout'
  }
</script>

<ul class="regions mono">
  {#if body?.sexpr_span}
    <li><button onclick={() => reveal(1)}>body r{body.id} · lines {body.sexpr_span.start_line}–{body.sexpr_span.end_line}</button></li>
  {/if}
  {#each bands as b (b.regionId)}
    <li style="padding-left: calc({b.depth + 1} * 14px)">
      <button onclick={() => reveal(b.fromLine)}>{b.glyph} {b.role} r{b.regionId} · lines {b.fromLine}–{b.toLine}</button>
    </li>
  {/each}
</ul>

<style>
  .regions { list-style: none; margin: 0; padding: var(--tp-space-3) var(--tp-space-5); overflow-y: auto; font-size: var(--tp-fs-sm); display: grid; gap: 2px; }
  button { color: var(--tp-text-2); text-align: left; }
  button:hover { color: var(--tp-focus); }
</style>
```

- [ ] **Step 8: Replace `src/lib/ui/Inspector.svelte`**

```svelte
<script lang="ts">
  import { app, type InspectorTab } from '../app/state.svelte'
  import { linearTypes, opCounts } from '../app/format'
  import Readout from './Readout.svelte'
  import PortsTab from './PortsTab.svelte'
  import RegionsTab from './RegionsTab.svelte'
  import Lock from './icons/Lock.svelte'

  const cell = $derived(app.focus)
  const counts = $derived(cell ? opCounts(cell) : null)
  const linear = $derived(cell ? linearTypes(cell) : [])
  const effects = $derived(cell ? (cell.raw.derived_effect_names.length ? cell.raw.derived_effect_names : cell.raw.declared_effect_names) : [])
  const origin = $derived(cell?.raw.origin)
  const TABS: { id: InspectorTab; label: string }[] = [
    { id: 'readout', label: 'READOUT' },
    { id: 'sexpr', label: 'S-EXPR' },
    { id: 'ports', label: 'PORTS' },
    { id: 'regions', label: 'REGIONS' },
  ]
</script>

<aside class="insp" aria-label="Inspector">
  {#if cell && counts}
    <header class="ih">
      <h2 class="title mono">{#if cell.tier === 'sealed'}<Lock size={13} /> {/if}{cell.name}</h2>
      <div class="meta mono">#{cell.shortHash} · {cell.raw.regions.length} regions · {counts.total} ops{cell.hasLoop ? ' · loop' : ''}</div>
      {#if origin}
        <div class="origin mono">
          SEALED {origin.package}@{origin.seq} · {origin.license} · author {origin.author_fingerprint.slice(0, 12)}
        </div>
      {/if}
      <div class="chips">
        <span class="chip eff">EFFECTS {effects.join(' ') || 'pure'}</span>
        {#if linear.length}<span class="chip lin">LINEAR {linear.join(' ')}</span>{/if}
        {#if cell.isRoot}<span class="chip">ROOT</span>{/if}
      </div>
    </header>

    <div class="tabs" role="tablist">
      {#each TABS as t (t.id)}
        <button role="tab" aria-selected={app.inspectorTab === t.id} onclick={() => (app.inspectorTab = t.id)}>{t.label}</button>
      {/each}
    </div>

    <div class="panel" role="tabpanel">
      {#if app.inspectorTab === 'readout'}
        <Readout {cell} decorated={true} />
      {:else if app.inspectorTab === 'sexpr'}
        <Readout {cell} decorated={false} />
      {:else if app.inspectorTab === 'ports'}
        <PortsTab {cell} />
      {:else}
        <RegionsTab {cell} />
      {/if}
    </div>
  {/if}
</aside>

<style>
  .insp {
    display: flex; flex-direction: column; min-width: 0; min-height: 0;
    background: var(--tp-panel); border-left: var(--tp-line) solid var(--tp-divider);
  }
  @media (max-width: 1100px) {
    .insp { grid-column: 1 / -1; border-left: 0; border-top: var(--tp-line) solid var(--tp-divider); }
  }
  .ih { padding: var(--tp-space-4) var(--tp-space-5) var(--tp-space-3); }
  .title { margin: 0; font-size: var(--tp-fs-lg); font-weight: 500; color: var(--tp-focus); display: flex; align-items: center; gap: 6px; overflow-wrap: anywhere; }
  .meta { margin-top: 2px; font-size: var(--tp-fs-xs); color: var(--tp-text-muted); }
  .origin { margin-top: 4px; font-size: var(--tp-fs-xs); color: var(--tp-sealed); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: var(--tp-space-3); }
  .chip { font: var(--tp-fs-xs) var(--tp-font-mono); padding: 3px 8px; border: var(--tp-line) solid var(--tp-control-border); border-radius: var(--tp-radius); color: var(--tp-text-2); }
  .chip.eff { color: var(--tp-call); border-color: var(--tp-call); }
  .chip.lin { color: var(--tp-linear); border-color: var(--tp-linear); border-style: dashed; }
  .tabs { display: flex; gap: 2px; padding: 0 var(--tp-space-5); border-bottom: var(--tp-line) solid var(--tp-divider); }
  .tabs button { padding: 6px 10px; font: var(--tp-fs-xs) var(--tp-font-mono); letter-spacing: .1em; color: var(--tp-text-muted); }
  .tabs button[aria-selected='true'] { color: var(--tp-text); box-shadow: inset 0 -2px 0 var(--tp-focus); }
  .panel { flex: 1; min-height: 0; display: flex; flex-direction: column; }
</style>
```

- [ ] **Step 9: Run the tests and confirm they pass**

Run: `npx vitest run src/lib/ui/Inspector.test.ts`
Expected: 4 passed. These tests stay off the READOUT tab on purpose: CodeMirror's layout measuring is not reliable under jsdom, and the readout is checked visually in Task 12.

- [ ] **Step 10: Verify and commit**

```bash
npm run check && npx vitest run && npm run build
git add src/lib/readout/sexpr-lang.ts src/lib/readout/decorations.ts src/lib/ui/Readout.svelte src/lib/ui/PortsTab.svelte src/lib/ui/RegionsTab.svelte src/lib/ui/Inspector.svelte src/lib/ui/Inspector.test.ts
git commit -m "feat(ui): inspector with CodeMirror readout, raw s-expr, ports and regions tabs"
```

---

### Task 12: Final verification (controller, not a worker)

- [ ] `sha256sum -c design-system/topos/SEAL.sha256` passes (the sealed files are untouched)
- [ ] `npm run check && npx vitest run && npm run build` all pass
- [ ] `grep -rnE '#[0-9A-Fa-f]{3,8}\b' src --include=*.svelte` finds no raw hex colors in components (hashes in strings are fine)
- [ ] `npm run dev`, then open `http://localhost:5173/#/cell/plain_stream_file` in Playwright and screenshot it. Check against the MASTER.md §11 checklist: theta band and bedrock notes in the readout; hex/plate/tab shapes; conduits; theme toggle to phosphor keeps sealed, bedrock and focus distinguishable; keyboard (`/`, arrows in the graph, Enter, `[`/`]`, Esc); no horizontal page scroll at 1280×720; drawer layout under 1100px.
- [ ] Report the results to the user with screenshots.

---

## Out of scope for this plan (next plans)

- BUNDLE MAP stage mode (whole-bundle clustered view, canvas renderer above ~100 cells)
- Bedrock contract card in the inspector (clicking a runtime tab)
- Self-hosted fonts (woff2) for offline use
- Trace overlay (`--trace-out` jsonl, Schema.md §3)
- Editor phase: compiler session transport, `?hole` slots, EDIT mode
