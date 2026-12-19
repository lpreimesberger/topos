// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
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
