// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger

/**
 * Hover help. One place for every plain-language explanation in the UI, so the
 * wording can be reviewed and edited without touching components.
 * Keep entries short: people read the first sentence and move on.
 */
export interface HelpEntry { term: string; body: string }

export const GLOSSARY: Record<string, HelpEntry> = {
  // ── Concepts ──────────────────────────────────────────────────────────
  cell: { term: 'Cell', body: 'One function-sized piece of a Binaric program. It is stored and named by a hash of its contents.' },
  hash: { term: 'Hash', body: 'The cell’s content fingerprint. Same code, same hash; change one character and the hash changes.' },
  root: { term: 'Root', body: 'An entry point of the bundle. The runtime starts a program here.' },
  sealed: { term: 'Sealed', body: 'Imported from a signed library package. It is fixed: you can read it and call it, but not change it.' },
  bedrock: { term: 'Bedrock', body: 'Runtime contracts: the operations the host provides, like files, network and clock. Binaric code touches the outside world only through these.' },
  'cap-law': { term: 'Cap law', body: 'What a runtime call does with the capability you pass in. preserve hands it back, mint creates a new one (opening a file), destroy uses it up (closing).' },
  effects: { term: 'Effects', body: 'What this cell may touch outside itself. The list covers everything it calls. “pure” means no side effects: same inputs, same outputs, every time.' },
  linear: { term: 'Linear', body: 'Values that must be used exactly once: capabilities (cap) and mutable buffers (buf). The compiler checks it, so a file can’t be leaked or closed twice.' },
  regions: { term: 'Regions', body: 'The nested blocks inside a cell: loop bodies, branches and match arms.' },
  ops: { term: 'Ops', body: 'Operations in the cell: each constant, primitive, call and block counts as one.' },
  loop: { term: 'Loop', body: 'This cell contains a θ (theta) loop.' },
  'provenance-unverified': { term: 'Unverified', body: 'This library code says which package it came from, but binaric could not check that claim, usually because the bundle was built before signed package records. Treat it like your own code until it is rebuilt.' },
  'provenance-invalid': { term: 'Invalid', body: 'This library code claims a package whose signature does not check out. The runtime refuses to run bundles like this.' },
  signature: { term: 'Signature', body: 'Reported by binaric when the graph was exported. Topos displays it and does not re-verify signatures.' },
  'bundle-counts': { term: 'Bundle', body: 'How many cells this bundle holds, and how many of them are sealed library cells.' },
  'bundle-id': { term: 'Bundle ID', body: 'The hash of the .bnr file this graph was exported from.' },
  schema: { term: 'Schema', body: 'Version of the graph JSON format that binaric exported.' },
  'read-only': { term: 'Read-only', body: 'Topos is a viewer for now. Editing arrives in the editor phase.' },
  'open-graph': { term: 'Open graph', body: 'Load a graph JSON file. Make one with: binaric bundle inspect <file.bnr> --graph-json' },

  // ── Places in the UI ──────────────────────────────────────────────────
  'index-roots': { term: 'Roots', body: 'Entry points: where programs in this bundle start.' },
  'index-cells': { term: 'Cells', body: 'This bundle’s own code, grouped by name prefix such as http/.' },
  'index-sealed': { term: 'Sealed', body: 'Cells imported from signed library packages, grouped by package.' },
  'index-bedrock': { term: 'Bedrock', body: 'Runtime contracts used by this bundle, grouped by family (fs, net, clock…).' },
  'mode-hood': { term: 'Neighborhood', body: 'The selected cell in the middle, with the cells it calls and the cells that call it around it.' },
  'mode-map': { term: 'Bundle map', body: 'Every cell at once, grouped into territories by root, name prefix or package. Scroll to zoom, drag to pan.' },
  territories: { term: 'Territories', body: 'The map’s groups: one per root, name prefix or library package. “shared” holds cells reached from several roots; “unreached” holds cells no root calls.' },
  hops: { term: 'Hops', body: '1-hop shows direct callers and callees; 2-hop adds their neighbors too.' },
  'legend-call': { term: 'Call', body: 'A line from one cell to a cell it calls.' },
  'runtime-families': { term: 'Runtime families', body: 'Groups of runtime contracts. Click one to light up every cell that uses it.' },
  'tab-readout': { term: 'Readout', body: 'The cell’s source with notes: colored bands for loops (θ), branches (γ), match arms (μ) and parallel blocks (∥), runtime calls, and clickable links to called cells. Hover a keyword to learn what it does.' },
  'tab-sexpr': { term: 'S-expr', body: 'The plain source text exactly as the compiler stores it, without the notes.' },
  'tab-ports': { term: 'Ports', body: 'What goes in and comes out, who calls this cell, what it calls, and which runtime contracts it uses.' },
  'tab-regions': { term: 'Regions', body: 'The nested blocks of this cell. Click one to jump to it in the readout.' },
  'ports-in': { term: 'In', body: 'The values this cell takes, with their types.' },
  'ports-out': { term: 'Out', body: 'The values this cell returns, in order.' },
  'ports-callers': { term: 'Called by', body: 'Cells that call this one.' },
  'ports-calls': { term: 'Calls', body: 'Cells this one calls.' },
  'ports-runtime': { term: 'Runtime', body: 'Runtime contracts this cell calls directly, with the cap law of each.' },
  'note-runtime': { term: 'Runtime call', body: 'A call into the host through a bedrock contract, followed by its cap law.' },
  'note-sealed': { term: 'Sealed call', body: 'A call into a signed library package.' },
  'note-loop': { term: 'Loop', body: 'A θ (theta) loop starts here.' },
  'count-theta': { term: 'θ theta', body: 'Loops in this cell.' },
  'count-gamma': { term: 'γ gamma', body: 'Branches (if / gamma) in this cell.' },
  'count-match': { term: 'μ match', body: 'Matches on a tagged value (ok / error and the like) in this cell.' },
  'count-bedrock': { term: 'Bedrock', body: 'Runtime calls in this cell.' },
}

/** Effect names, shown under the EFFECTS hint for the cell at hand. */
export const EFFECTS: Record<string, string> = {
  pure: 'no side effects',
  io: 'console: stdin, stdout, stderr, logs',
  kv: 'key-value store',
  secret: 'secret store',
  clock: 'time and timers',
  http: 'HTTP requests and responses',
  fs: 'files and directories',
  net: 'network sockets',
  crypto: 'keys, signing, encryption, randomness',
  hw: 'hardware: pins, buses, display',
  raw: 'raw hardware access, below the hw contracts',
  sched: 'concurrent tasks and channels',
  proc: 'child processes',
  env: 'environment variables',
}

/** S-expr words. Shown when hovering them in the readout. */
export const KEYWORDS: Record<string, HelpEntry> = {
  program: { term: 'program', body: 'The cell’s header: the effects it may use, its inputs and its output types.' },
  const: { term: 'const', body: 'A literal value: a number, bool, string or bytes.' },
  prim: { term: 'prim', body: 'A built-in pure operation such as add, compare or concat. No side effects.' },
  bedrock: { term: 'bedrock', body: 'A call into the runtime (the host). This is how code reaches files, network, clock and so on.' },
  periph: { term: 'periph', body: 'A hardware operation on a device: pins, buses, display.' },
  typed: { term: 'typed', body: 'An operation on a typed channel, which carries values of one type between tasks.' },
  call: { term: 'call', body: 'Runs another cell (@name or #hash) and uses its results.' },
  spawn: { term: 'spawn', body: 'Starts another cell as a concurrent task through the scheduler.' },
  gamma: { term: 'γ gamma', body: 'A decision: runs one of several branches depending on a value. “if” is the two-way form.' },
  if: { term: 'if', body: 'Two-way branch: then or else. Shorthand for gamma.' },
  select: { term: 'select', body: 'Picks one of two plain values based on a bool. No branches needed.' },
  theta: { term: 'θ theta', body: 'A loop. The body runs at least once and repeats while its first result is true.' },
  match: { term: 'μ match', body: 'Branches on which variant a tagged value holds, for example ok or error.' },
  inject: { term: 'inject', body: 'Builds a tagged value, for example wraps a result as the ok variant.' },
  par: { term: '∥ par', body: 'Branches that may run in parallel. They never share inputs.' },
  seq: { term: 'seq', body: 'Forces order: hands its values on only after everything that produced them has finished.' },
  results: { term: 'results', body: 'The values a block returns. Every block ends with one.' },
  branch: { term: 'branch', body: 'One path of a gamma or par.' },
  arm: { term: 'arm', body: 'One case of a match.' },
  cap: { term: 'cap', body: 'A capability: a permission to use one resource, such as stdout, a file or a socket. Linear: used exactly once, then handed back or closed.' },
  buf: { term: 'buf', body: 'A mutable byte buffer. Linear: used exactly once, finally frozen into bytes.' },
  hole: { term: 'hole', body: 'An unfinished spot, left to be filled in by an edit.' },
}

/** Help for a word in the s-expr text, including sigils (%var, @cell, ?hole). */
export function keywordHelp(word: string): HelpEntry | null {
  if (word.startsWith('%')) return { term: word, body: 'A local value. It is defined once and read wherever it appears.' }
  if (word.startsWith('@')) return { term: word, body: 'Another cell, by name. Click to open it.' }
  if (word.startsWith('#')) return { term: 'cell hash', body: 'Another cell, by content hash. Click to open it.' }
  if (word.startsWith('?')) return KEYWORDS.hole
  return KEYWORDS[word] ?? null
}
