<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Topos

A web viewer for [Binaric](https://github.com/lpreimesberger/binaric) bundles.
Open the graph a bundle exports and browse its cells: who calls what, which
library packages and runtime contracts it uses, and each cell's source with
notes explaining it.

Topos is read-only for now. Editing comes in a later phase.

**Words used here:**
- A **bundle** is a `.bnr` file.
- A **cell** is one function-sized piece of a program, named by a hash of its contents.
- A **sealed cell** comes from a signed library package.
- **Bedrock** means the runtime contracts (files, network, clock…) that a cell calls to reach the outside world.

Not sure what something means? Hover it: most labels, chips and source keywords explain themselves.

## Quick start

You need a graph to look at. Export one from any bundle with the compiler:

```sh
binaric bundle inspect app.bnr --graph-json > app.graph.json
```

Then open it in Topos in one of these ways:

- **Drag** `app.graph.json` onto the Topos window, or click **OPEN GRAPH** in the top bar.
- **Link to it:** `https://<where Topos is hosted>/?graph=<url of the graph>`. The graph URL may be relative to the site (`?graph=samples/app.graph.json`). If it is on another site, that site must allow cross-origin requests (CORS).

With no `?graph=`, Topos opens its built-in sample, a small HTTP server called bhttpd.

## Running it

### From a release (no build tools)

Every release on the [Releases page](https://github.com/lpreimesberger/topos/releases)
is a ready-to-serve static site, tested against a specific binaric release that the release name records.

```sh
gh release download --repo lpreimesberger/topos --pattern 'build-*.tar.gz'
mkdir topos && tar xzf build-*.tar.gz -C topos
cd topos && python3 -m http.server 8080      # then open http://localhost:8080
```

It has to be served over HTTP: opening `index.html` straight from disk won't load graphs.
It works from any subfolder, so you can host it on any static file host.
To make graphs available by link, put them in the folder, for example `samples/app.graph.json`, and open `?graph=samples/app.graph.json`.

### From source

Needs Node.js 22.12 or newer.

```sh
npm ci
npm run dev        # http://localhost:5173 with live reload
npm run build      # static site in dist/
```

## Finding your way around

The screen has four parts:
- **Cell index** on the left: roots, your cells, sealed packages and bedrock families. Search it with `/`.
- **Stage** in the middle: either the neighborhood or the bundle map.
- **Inspector** on the right: the selected cell's details.
- **Status bar** at the bottom.

Selecting a cell anywhere makes it the focus. The URL follows the focus (`#/cell/<name>@<hash>`), so links and the browser's back and forward buttons work.

**Neighborhood view.** The selected cell sits in the middle:
- cells that call it on the left
- cells it calls on the right
- sealed library cells and runtime contracts on the far right

Switch between 1 and 2 hops with the button in the header.

**Bundle map.** Every cell at once, grouped into territories:
- one territory per root, per name prefix (like `http/`) and per library package
- `shared` holds cells reached from several roots
- `unreached` holds cells no root calls

Scroll to zoom and drag to pan. Click a territory to fly to it. Click a cell once to select it, and again (or double-click) to open it in the neighborhood view. The **Runtime** dock on the right lights up every cell that uses a runtime family.

**Inspector tabs:**
- **Readout:** the source, with notes. Colored bands mark loops (θ), branches (γ), match arms (μ) and parallel blocks (∥). Lines are labeled where the cell calls the runtime or a library. Names of other cells are links.
- **S-expr:** the plain source exactly as the compiler stores it.
- **Ports:** what goes in and out, who calls this cell, what it calls, and which runtime contracts it uses.
- **Regions:** the cell's nested blocks. Click one to jump to it in the readout.

**Trust labels.** Topos shows what the compiler reports and never checks signatures itself; the runtime does that.
- A library cell whose package claim the compiler couldn't verify is marked **UNVERIFIED**.
- A library cell whose package signature failed is marked **INVALID**.
- The top bar shows the bundle's signature and provenance status.

### Keyboard

| Key | Where | Does |
| --- | --- | --- |
| `/` | anywhere | search cells |
| `m` | anywhere | switch between neighborhood and bundle map |
| `[` / `]` | anywhere | back / forward |
| ↑ ↓ | cell index | move through the list |
| arrows | neighborhood | move between cells; Enter opens one, Esc goes back |
| arrows | bundle map | move between territories (zoomed out) or cells (zoomed in) |
| Enter | bundle map | fly into the selected territory |
| `+` / `-` / `0` | bundle map | zoom in / out / fit the whole bundle |
| Esc | bundle map | zoom out, then go back |
| Enter | readout | open the cell link under the cursor |

The status bar's **THEME** button switches between the default Astrogation theme and Phosphor.

## Releases and the compiler

Topos never needs rebuilding for a new bundle. What can break it is the compiler changing the shape of its graph JSON. The release workflow (`.github/workflows/release.yml`) runs whenever `main` changes, when binaric publishes a release (checked hourly), or by hand. Each run:

1. downloads the newest binaric release
2. exports every bundle in `fixtures/bnr/`, plus the compiler's `hello_world.bnr`
3. runs the type check, the unit tests, and a contract test on those fresh graphs
4. publishes a release named `build-<topos commit>-binaric-<compiler tag>`

A run that fails publishes nothing, so the newest release always works with the compiler named in it. To check a bundle against the current compiler locally:

```sh
mkdir -p /tmp/graphs
binaric bundle inspect fixtures/bnr/bhttpd.bnr --graph-json > /tmp/graphs/bhttpd.graph.json
TOPOS_GRAPHS_DIR=/tmp/graphs npx vitest run src/test/compiler-contract.test.ts
```

## Development

```sh
npm test               # unit tests (Vitest)
npm run check          # type check (svelte-check)
npm run sample         # re-export the demo graph from fixtures/bnr/bhttpd.bnr
npm run sample:big     # generate a 3,000-cell graph for testing the map
```

The generated graph is `public/samples/synthetic-3000.graph.json`; open it with `?graph=samples/synthetic-3000.graph.json`.

**Where things live:**
- `src/lib/graph`: loads the graph and builds the model
- `src/lib/map`: bundle map layout and drawing
- `src/lib/readout`: the annotated source view
- `src/lib/ui`: Svelte components
- `src/lib/help/glossary.ts`: all hover-help wording, in one file

The look is defined by a sealed design system in
[`design-system/topos/`](design-system/topos/MASTER.md). Components use its `--tp-*` tokens only. See [`CLAUDE.md`](CLAUDE.md) for the rules on changing it.

The graph format is specified in the compiler repo:
[`GRAPH_JSON_v1.md`](https://github.com/lpreimesberger/binaric/blob/main/GRAPH_JSON_v1.md).

## License

MIT. See [LICENSE](LICENSE).
Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger.
