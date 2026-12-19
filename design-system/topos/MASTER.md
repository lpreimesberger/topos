<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Design System Master File — Topos

> **SEALED 2026-12-19 · v1.2** (v1.2: US English spelling, SPDX license header. v1.1: bedrock split from sealed cells as a third tier). This file and `tokens.css` are the source of truth for every Topos UI.
> Do **not** change them (or regenerate them with `--persist --force`) without explicit user approval
> in the current conversation. After an approved change, bump the version line here and re-seal:
> `sha256sum design-system/topos/MASTER.md design-system/topos/tokens.css > design-system/topos/SEAL.sha256`
> Verify: `sha256sum -c design-system/topos/SEAL.sha256`.
>
> **LOGIC:** When building a specific view, first check `design-system/topos/pages/<view>.md`.
> If it exists, its rules override this file for that view only. Otherwise follow this file.

---

**Project:** Topos, a browser and (later) editor for Binaric bundles
**Theme:** Astrogation (default) · Phosphor (alternate, not active; `themes/phosphor.css`)
**Style basis:** ui-ux-pro-max `hud-sci-fi-fui` with `dark-mode-oled` restraint, tuned for long reading sessions
**Design dials:** Variance 6 (balanced) · Motion 3 (subtle) · Density 8 (dense / tool)
**Token file:** `tokens.css`, semantic `--tp-*` custom properties
**Concept art:** `concepts/theme-study-2026-12-18.html` (A = Astrogation, B = Console [rejected, two ideas borrowed], C = Phosphor)
**Origin refs:** `/theme.jpeg` (designer concept; layout basis), `/lcars.webp` (mood reference only)

---

## 1. Vocabulary (use these words in UI copy and code)

| Term | Meaning | Source in graph JSON |
|---|---|---|
| **bundle** | a `.bnr` file | `bundle.*` |
| **graph** | the compiler's JSON dump of a bundle (`binaric bundle inspect --graph-json`, schema v1) | root object |
| **cell** | one subgraph (a named program) | `subgraphs[]` |
| **root** | an entry cell | `subgraphs[].is_root`, `bundle.roots[]` |
| **sealed cell** | a cell imported from a signed package (or its package-internal callee); immutable | `subgraphs[].sealed`, `subgraphs[].origin`, `call_target_sealed` |
| **bedrock** | host/runtime capability contract (fs, net, conn, hw …); not a cell, never editable | ops with `kind: "bedrock"`, `contract_id`, `cap_law`, `effect` |
| **region** | a body, gamma branch, theta body, match arm, or par branch inside a cell | `regions[].role` |
| **hop** | call-graph distance from the focused cell | derived from `call_targets` |
| **readout** | the human-readable s-expr view of a cell | `subgraphs[].sexpr` + node metadata |

Never write "node" in user-facing copy where "cell" is meant. Inside a cell, RVSDG nodes are called **ops**. There are three provenance tiers: **your cells** (editable), **sealed cells** (from a package), and **bedrock** (the runtime).

## 2. Layout paradigm (shared by all themes; sealed)

```
┌───────────────────────────── top bar (48) ──────────────────────────────┐
│ logo · bundle › root › … › cell (breadcrumb) ·· sig status · counts     │
├──────────┬──────────────────────────────────────────┬───────────────────┤
│ CELL     │ STAGE: neighborhood graph                │ INSPECTOR         │
│ INDEX    │ focus cell centered on polar hop rings      │ title · hash      │
│ (220)    │ callers ← left · sealed/bedrock → right            │ effect/linear     │
│ roots    │ siblings & hop ≥ 2 recede "in the distance" │ tabs: READOUT ·   │
│ cells    │ legend (bottom-left)                       │ S-EXPR · PORTS ·  │
│ sealed   │                                            │ REGIONS  (360)    │
├──────────┴──────────────────────────────────────────┴───────────────────┤
│ MODE badge · schema · op counts ········ effects · bundle hash (30)     │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Single focus model.** Exactly one *focus cell* at a time. Selecting it anywhere (rail, graph, breadcrumb, readout call link) re-centers the stage, updates the inspector, and pushes to history. Back/forward and deep links (`#/cell/<name-or-hash>`) must work.
- **Stage modes:** `NEIGHBORHOOD` (default, 1-hop or 2-hop) and `BUNDLE MAP` (all cells, clustered by name prefix such as `http/` and `prims/`). Switch from the stage header.
- **Cell index** groups: ROOTS, CELLS (folds shared `prefix/`), SEALED (grouped by `origin.package@seq`), BEDROCK (grouped by contract family, `binaric.<family>.*`). Each row shows a right-aligned hint: effects for roots, out-degree `n→` for cells, `θ` if the cell has a loop.
- **Inspector** stays readable at all times; it is the future edit surface.
- **Minimum viewport** 1280×720. Below 1100px wide, the inspector becomes a bottom drawer. Never scroll the page horizontally.

## 3. Theme: Astrogation (concept A plus the tweaks below)

Palette (all text pairs ≥ 4.5:1 on `--tp-bg`; see `tokens.css` for the full list):

| Role | Token | Hex | Use |
|---|---|---|---|
| Background | `--tp-bg` | `#05090E` | app |
| Panel | `--tp-panel` | `#060B11` | rail, inspector |
| Divider | `--tp-divider` | `#15283A` | 1px panel rules |
| Text | `--tp-text` | `#CFE3EE` | primary (never pure white) |
| Text 2 | `--tp-text-2` | `#9FB7C6` | secondary |
| Muted | `--tp-text-muted` | `#7891A3` | labels, hashes (6.1:1) |
| Focus / cell | `--tp-focus` | `#3BE0FF` | active cell, selection, focus ring |
| Call | `--tp-call` | `#FFB547` | call edges, effects |
| Sealed | `--tp-sealed` | `#FF8A95` | sealed text and edges; badge stroke `#FF5A6A` |
| Linear | `--tp-linear` | `#C59BFF` | `cap` and `buf` values |
| OK | `--tp-ok` | `#5BF0A8` | signature verified, READ-ONLY badge |

**Tweaks vs. concept A (sealed decisions):**
1. **Orthogonal conduits** (borrowed from B): call edges are routed horizontal–vertical–horizontal with 6px rounded corners, 1.5px, no glow. No curved spline spaghetti.
2. **Glow budget = 1.** Only the focus cell glows (`--tp-glow`). No glowing text, edges, or chrome, ever.
3. **Depth instead of clutter:** hop-2 and sibling cells render smaller (r × 0.65), in `--tp-cell-distant`, with muted labels, so they read as "in the distance". Hop ≥ 3 is not drawn; it becomes a `+n` count stub on its parent.
4. **Muted grays raised to pass AA** (`#7891A3` text, `#6E8798` comments). Anything below 4.5:1 is decoration only.
5. **Mode bar** (borrowed from B): the status bar's left slot is a solid mode badge, `READ-ONLY` (ok green) now and `EDIT` (focus cyan) later.
6. **Redundant encoding** (borrowed from C): meaning never depends on color alone (see §5).

## 4. Typography

- **UI chrome:** Space Grotesk 400/500/600 (`--tp-font-ui`)
- **Code, identifiers, hashes, graph labels:** JetBrains Mono 400/500/700 (`--tp-font-mono`)
- Self-host both fonts (woff2) when the app ships; the editor must work offline. Google Fonts is fine for prototypes.
- Sizes: 13px UI default; 12px rail and readout; 11px section labels and status; 10px only for SVG graph sublabels. Labels use uppercase with 0.12em tracking.
- Readout line height is 1.6. Use tabular numbers for line gutters and counts.

## 5. Graph visual encoding (sealed)

| Thing | Shape | Color | Redundant cue |
|---|---|---|---|
| Focus cell | hex, r = 44, inner hex + spokes | `--tp-focus` + glow | `ACTIVE CELL` tag |
| White-box cell (hop 1) | hex, r = 28 | `--tp-cell` | name + "hop 1 · caller/callee" |
| Distant cell (hop 2, sibling) | hex, r = 18 | `--tp-cell-distant` | muted label |
| Sealed cell | gunmetal **rounded plate** 116×68 | `--tp-sealed` | lock glyph + `SEALED` badge + `package@seq` line |
| Bedrock contract | flat **port tab** 96×28, notched left edge, docked on the stage's right edge | `--tp-bedrock` | `RUNTIME` tag + effect name (`net`, `fs`, `hw` …); no lock |
| Call edge | orthogonal conduit, solid | `--tp-call` | arrowhead at the callee end |
| Sealed edge | orthogonal conduit, dashed `4 4` | `--tp-sealed` | dash pattern |
| Bedrock edge | orthogonal conduit, dotted `1 3` | `--tp-bedrock` | dot pattern |
| Linear value (readout/ports) | — | `--tp-linear` | dotted underline |
| Root cell | hex + outer notch ring | `--tp-cell` | `ROOT` tag |
| Error / risk | — | `--tp-danger` | ▲ glyph + text |

- Layout: callers on the left, your callees in the middle-right, sealed cells in the far-right column, bedrock port tabs docked on the right edge (deduplicated by `contract_id` base, the part before `#`). Polar hop rings (1-hop, 2-hop) are decoration in `--tp-ring` with 15° ticks; they never carry data.
- Above ~100 visible cells, render to canvas (SVG is fine below that). In BUNDLE MAP, cluster by name prefix before rendering.
- Every graph cell is keyboard-focusable: arrow keys move between neighbors, Enter refocuses, Esc returns to the previous focus. An adjacency list in the inspector's PORTS tab is the accessible source of truth.

## 6. Readout (inspector) rules

- Show the s-expr with: a line gutter; a **region band** (left rule `--tp-sx-region-rule` + faint fill) for theta, gamma, match and par bodies, headed by a glyph (`θ` loop, `γ` branch, `μ` match, `∥` par); and collapsible regions.
- Resolve `call #hash` to cell names as clickable links that refocus. Annotate each `bedrock` op with `↳ RUNTIME contract_id · cap_law` in `--tp-bedrock`. Annotate calls to sealed cells with `↳ [lock-svg] package@seq`.
- Linear types (`cap`, `buf`) are always `--tp-linear` with a dotted underline.
- A theta's continue condition gets a trailing `⟲ while %var` annotation.
- The raw `S-EXPR` tab is the unmodified compiler text; the `READOUT` tab may decorate it but must not reorder it.
- **Editor-forward:** `?hole` renders as a dashed `--tp-hole` slot box. Sealed cells' readouts are always read-only, showing the lock, `origin.package@seq`, license and author fingerprint (first 12 hex) in the header. Bedrock has no readout, only a contract card (id, cap_law, effect).

## 7. Spacing, shape, motion

- Spacing scale 2/4/8/12/16/24/32 (`--tp-space-1..7`); density 8, built for a dense tool.
- Radii: 2–3px for controls and chips, 6px for sealed plates. No pills (that was B's language).
- Borders are 1px hairlines in `--tp-divider`. No drop shadows; depth comes from the surface steps `bg → panel → raised → selected`.
- Motion: 120ms hover, 200ms panel changes, 320ms graph re-center (cells tween to new positions; this preserves spatial continuity). Animate only transform and opacity. No idle or ambient animation: no scanning beams, blinking or ticker text. `prefers-reduced-motion` turns all durations to 0.

## 8. Theming contract

- Components use **only** semantic `--tp-*` tokens. No raw hex, no `--ast-*` primitives in components.
- Themes switch with `<html data-theme="astrogation|phosphor">`. A theme file may only override `--tp-*` tokens; it may not change layout, sizes, or graph shapes.
- Phosphor is single-hue, so shape cues are mandatory in components: hatched fill + double border for sealed, notched port-tab shape for bedrock, dotted underline for linear, inverted fill for focus. Build these cues in from day one so Phosphor works without component changes.

## 9. Accessibility (CRITICAL)

- Text contrast ≥ 4.5:1 (verified for both themes; recheck on any token change). Non-text UI ≥ 3:1.
- Visible focus ring everywhere: 2px `--tp-focus` outline with 2px offset.
- Full keyboard operation (rail ↑↓, graph arrows, `/` search, `[` `]` back/forward).
- Icons are SVG (Lucide-style 1.5px stroke). No emoji as icons. Icon-only buttons need `aria-label`.

## 10. Anti-patterns (do not do)

- Decorative fake telemetry: CPU, temperature, memory, network meters, or random numbers (the concept art's filler).
- Glow on text or edges; neon on large areas; pure `#FFFFFF` text.
- Curved bezier "spaghetti" edges; drawing hop ≥ 3 cells.
- Color-only meaning; blinking, glitch effects, or scanlines in Astrogation.
- LCARS imitation (elbows, pills, Antonio caps): rejected direction B.
- Light mode (not planned).

## 11. Pre-delivery checklist

- [ ] Only `--tp-*` tokens used; `sha256sum -c design-system/topos/SEAL.sha256` passes
- [ ] Theme swap to `phosphor` leaves every meaning distinguishable
- [ ] Contrast ≥ 4.5:1 text / 3:1 UI
- [ ] Keyboard: rail, graph, readout, search all reachable; focus visible
- [ ] Deep link + back/forward restore focus cell
- [ ] `prefers-reduced-motion` respected
- [ ] No horizontal scroll at 1280×720; drawer layout below 1100px
