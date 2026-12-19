// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { readFileSync } from 'node:fs'
import { parseGraph } from '../lib/graph/load'

export function fixtureText(): string {
  return readFileSync('src/test/data/bhttpd-legacy.graph.json', 'utf8')
}
export function fixtureDoc() {
  return parseGraph(fixtureText())
}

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

/**
 * The fixture as binaric 0.1+9 and later export a bundle whose package
 * provenance is claim-only: package cells keep their origin but are not
 * sealed, and calls to them are not marked sealed.
 */
export function unverifiedFixtureDoc() {
  const doc = fixtureDoc()
  doc.bundle!.provenance_status = 'unverified'
  for (const sg of doc.subgraphs) {
    if (sg.origin) {
      sg.sealed = false
      sg.origin.verification = 'unverified'
    }
    for (const r of sg.regions) for (const n of r.nodes) if ('call_target_sealed' in n) n.call_target_sealed = false
  }
  return doc
}
