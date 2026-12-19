// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
/**
 * Contract test against a real compiler. CI exports fresh graphs with the
 * current binaric release into TOPOS_GRAPHS_DIR and runs this file; locally it
 * is skipped unless you set the variable:
 *   TOPOS_GRAPHS_DIR=/tmp/graphs npx vitest run src/test/compiler-contract.test.ts
 * It checks structure only (every graph loads and every view can be built), so
 * a new compiler that changes counts or flags does not fail it, but one that
 * changes the shape of the JSON does.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseGraph } from '../lib/graph/load'
import { buildModel } from '../lib/graph/model'
import { buildTerritories } from '../lib/map/territories'
import { packTerritories } from '../lib/map/pack'
import { buildReadout } from '../lib/readout/readout'

const dir = process.env.TOPOS_GRAPHS_DIR
const files = dir ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : []

describe.skipIf(!dir)('graphs exported by the current compiler', () => {
  it('has graphs to check', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  for (const f of files) {
    it(f, () => {
      const doc = parseGraph(readFileSync(join(dir!, f), 'utf8'))
      const model = buildModel(doc)
      expect(model.cells.length).toBeGreaterThan(0)
      for (const cell of model.cells) {
        expect(typeof cell.raw.sexpr).toBe('string')
        buildReadout(cell, model)
      }
      const layout = packTerritories(buildTerritories(model))
      expect(layout.cells.length).toBe(model.cells.length)
    })
  }
})
