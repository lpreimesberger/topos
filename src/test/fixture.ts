// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { readFileSync } from 'node:fs'
import { parseGraph } from '../lib/graph/load'

export function fixtureText(): string {
  return readFileSync('public/samples/bhttpd.graph.json', 'utf8')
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
