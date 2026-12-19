<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Bundle map: design

Status: approved in chat, 2026-12-18. Implements the `BUNDLE MAP` stage mode reserved in `design-system/topos/MASTER.md` §2 and §5. Sealed design files do not change.

## Purpose

**Orientation.** The map shows the shape of the whole bundle at a glance and works as a launchpad: find a cell, then open it in `NEIGHBORHOOD`. It must stay usable at thousands of cells, so it has level-of-detail and zoom from day one.

Out of scope: minimap, saved camera positions, editing, a full effect/impact view, sub-territories for nested prefixes.

## 1. Territories (data)

Every cell belongs to exactly one territory. The first rule that matches wins:

| # | Rule | Territory key | Label |
|---|---|---|---|
| 1 | sealed cell | `pkg:<package@seq>` (`pkg:?` if it has no origin) | `package@seq` (lock) |
| 2 | is a root | `root:<root id>` | root name |
| 3 | name has a prefix: the first segment before `/`, where a `/` at index 0 means no prefix, and unnamed cells (`raw.name === null`) never have one | `pfx:<segment>` | `<segment>/` |
| 4 | reached by exactly one root | `root:<that root id>` | root name |
| 5 | reached by two or more roots | `shared` | `shared` |
| 6 | reached by no root | `unreached` | `unreached` |

- **Clustering:** MASTER.md §5 says "cluster by name prefix". This spec reads that as: prefixes cluster first wherever they exist, and root reach is the fallback for unprefixed cells. That reading was approved in chat.
- **Reach** follows `callees` from every root, through any tier. Rule 4 counts distinct roots that reach the cell, so a root reached by another root still stays in its own territory under rule 2. Self-calls are already dropped by the model.
- **Depth:** a single depth map is built in passes.
  1. A multi-source BFS from all roots at depth 0.
  2. Unassigned cells with no callers become depth 0 and seed another BFS.
  3. While cells remain (pure cycles), the remaining cell with the lowest model index seeds a BFS at depth 0.
  - BFS visits callees in model order. The first assignment wins.
- **Rows:** inside a territory, cells are grouped by depth. Depths are compressed to consecutive rows (a package whose shallowest cell has depth 5 starts at row 0). Each row is sorted by name, with `id` as the tiebreak. The layout changes only when the call structure or names change.
- **Edge cases:**
  - **No cells:** the map shows an empty-state message.
  - **No roots:** every cell lands in `unreached`, or in its prefix or package territory.
  - **One territory:** no conduits are drawn, and the map fits that territory.
  - **No bedrock:** the dock is hidden.
- **Order:** root territories (by root name), then `shared`, prefixes A–Z, packages A–Z, then `unreached`.
- **Conduits:** every call whose two ends are in different territories is aggregated into one conduit per ordered territory pair, with a count. A conduit into a package territory is a sealed conduit (dashed with `--tp-edge-seal-dash`, `--tp-sealed`); the rest use `--tp-call`.
- **Runtime dock:** one entry per bedrock family (`binaric.fs`), with a total use count and the ids of the cells using it.

Code: `src/lib/map/territories.ts`, pure TS, no UI.

## 2. Layout (world coordinates)

- Each cell has a pitch of 132 × 96 world units. At zoom 1 that fits a labeled hex.
- A territory's width in columns is `clamp(ceil(sqrt(2n)), 3, 200)`, which keeps even a 3,000-cell territory landscape. A depth row longer than that wraps onto more lines, and depth groups are separated by an extra 16 units. Every territory has a 40-unit header and 24-unit padding.
- Territories are shelf-packed in order with 64-unit gaps. The shelf width targets a landscape aspect (`sqrt(total area × 1.6)`, but never narrower than the widest territory).
- Conduits run as orthogonal elbows between territory centers. They're drawn under the territory fills, so they show only in the gaps. The count label sits at the conduit's midpoint and is drawn on top.

Code: `src/lib/map/pack.ts`.

## 3. Camera and level of detail

- The camera is `{tx, ty, k}`, with `screen = world × k + t`. Zoom runs from `0.02` to `2`. Wheel and pinch zoom around the cursor (factor `1.0015^-deltaY`), and drag pans.
- The detail level comes from the on-screen cell pitch `132 × k`:
  - **territories** below 14px: walls, labels, counts, conduits.
  - **density** from 14 to 80px: cells as dots, plus intra-territory edges, faint.
  - **cells** at 80px or more: hexes and plates with labels.
- **Focus camera:** fit the focus cell's territory, with `k` clamped to `[0.6, 1.2]`. If the clamp raised `k`, center on the cell instead of the territory.
- **Fly:** animate the camera over `--tp-dur-refocus`, read with `getComputedStyle` and parsed as ms (320ms), with ease-out. The reduced-motion tokens set it to near zero, which jumps.

Code: `src/lib/map/camera.ts` and `src/lib/map/lod.ts`.

## 4. Rendering

- **Canvas** draws everything at every level, culled to the viewport: conduits, territory walls (a rectangle with the top-left and bottom-right corners cut at 12 world units, as in the approved mockup), labels and counts, dots or cells, intra-territory edges, and hover/selection highlights. Colors are read from the `--tp-*` custom properties at draw time, so the Phosphor theme works without extra code.
- **SVG overlay:** at the **cells** level, when 100 or fewer cells are visible (the threshold in MASTER.md §5), those cells are also drawn as the existing `HexCell` / `SealedPlate` components in an SVG layer. That gives focus rings, hover, `aria-label`s and keyboard focus. In this case the canvas skips its own cell glyphs. The overlay wrapper sets `:global(.node), :global(.plate) { transition: none }` so overlay nodes never lag a pan. Overlay cells use `LaidNode` kind `cell` (r 28), and the selected cell uses kind `focus`. Roots get the existing root ring through `isRoot`.
- **Device pixel ratio:** the canvas backing store is scaled by `devicePixelRatio`.

Code: `src/lib/map/draw.ts` (pure drawing over a `CanvasRenderingContext2D`), `src/lib/ui/map/BundleMap.svelte`, and `src/lib/ui/map/MapDock.svelte`.

## 5. Interaction and app integration

- **Mode switch:** the stage header gets `NEIGHBORHOOD` / `BUNDLE MAP` tabs, and `m` toggles them (same guards as the other global keys). The existing neighborhood view moves unchanged into `Neighborhood.svelte`, and `Stage.svelte` becomes the header plus a mode switch.
- **Routing:** `route.ts` gets `routeHash(mode, cell | null)` and `parseRoute(hash) → { mode, ref } | null`. `cellHash` and `parseHash` stay as hood-mode wrappers. `#/map` with no ref means map mode at the entry cell and is not canonicalized. Hashless cells use the name only. The map route is `#/map/<name@hash>` (`#/map` alone is fine). It uses the same parsing, canonicalization and in-app history as `#/cell/…`. `app.mode` comes from the hash, and `app.go(id, mode?)` keeps the current mode unless one is given.
- **Pointer:**
  - Clicking a territory flies to it.
  - Clicking a cell selects it: `app.go(id)` in map mode, which updates the inspector and the URL. Selection pushes history like any other navigation, so Back walks back through selections.
  - Clicking or activating the already-selected cell (or double-clicking any cell) opens it in `NEIGHBORHOOD`.
- **Hover:** hovering a cell highlights it plus its callers and callees, draws their call lines, and dims everything else. Hovering a territory raises its wall.
- **Runtime dock:** a strip of HTML toggle buttons on the right edge of the map, one per family with its count. At most one family is pressed at a time, and pressing it again clears it. While a family is pressed, the cells using it are highlighted and the rest are dimmed.
- **Entering the map** uses the focus camera on the current cell. When `app.focusId` changes from outside the map (rail, search, history), the camera flies to the new focus unless that cell is already visible at the cells level.
- **Keyboard:**
  - The canvas is focusable.
  - At the territories and density levels, arrows move a territory cursor (drawn as a focus ring) and Enter flies to that territory.
  - At the cells level, arrows move between overlay cells (reusing `nearestInDirection`) and Enter activates.
  - `+`/`-` zoom around the center and `0` fits the bundle.
  - Esc flies out to fit the bundle if the view is zoomed in past it. Otherwise it calls `app.back()`.
- **Accessibility:** the canvas has `role="img"` and a text summary (counts of territories and cells). The cell index rail stays the accessible way into every cell.

## 6. Testing

- Unit tests:
  - territory assignment on the bhttpd sample: `root:serve_http` 6, `root:serve_https` 6, `shared` 22, `pkg:binaric-http@2` 4, `pkg:binaric-primitives-pure@1` 8.
  - rows, conduits and dock.
  - packing: no overlaps, deterministic.
  - camera maths, the detail thresholds and hit-testing.
  - a smoke test of `draw()` against a recording context.
- **Scale:** `scripts/synthetic.mjs` generates a valid schema-v1 graph (3,000 cells, 16 prefixes, 4 packages, 12 roots, about 12k calls, bedrock families). `npm run sample:big` writes it to `public/samples/synthetic-3000.graph.json` (git-ignored). A test asserts that `buildTerritories` and `packTerritories` on it finish in under 250ms. The bound is generous so CI isn't flaky; the target is about 50ms locally.
- Component tests: the mode tabs and `m` switch modes and rewrite the hash, `#/map/<ref>` loads into map mode, and the dock toggles `aria-pressed`.
- Manual check: headless screenshots of both samples at the territories level and the cells level.
