// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
import { describe, expect, it } from 'vitest'
import { buildModel, packageFlag, packageSub, provenanceFlag } from './model'
import { buildReadout } from '../readout/readout'
import { buildTerritories } from '../map/territories'
import { fixtureDoc, unverifiedFixtureDoc } from '../../test/fixture'

describe('package provenance', () => {
  it('reports nothing for exports that predate the verification field', () => {
    const m = buildModel(fixtureDoc())
    const sealed = m.cells.filter((c) => c.tier === 'sealed')
    expect(sealed).toHaveLength(12)
    expect(sealed.every((c) => c.provenance === null && provenanceFlag(c) === null)).toBe(true)
  })

  it('keeps unverified package cells as library cells, flagged', () => {
    const m = buildModel(unverifiedFixtureDoc())
    const pkg = m.cells.filter((c) => c.packageKey)
    expect(pkg).toHaveLength(12)
    expect(pkg.every((c) => c.tier === 'sealed' && provenanceFlag(c) === 'UNVERIFIED')).toBe(true)
    expect(packageSub(pkg[0])).toBe(`${pkg[0].packageKey} · unverified`)
    expect(packageFlag(m.packages.get(pkg[0].packageKey!)!)).toBe('UNVERIFIED')
  })

  it('still marks calls into unverified packages in the readout', () => {
    const m = buildModel(unverifiedFixtureDoc())
    const notes = m.cells.flatMap((c) => buildReadout(c, m).notes).filter((n) => n.kind === 'sealed-call')
    expect(notes.length).toBeGreaterThan(0)
    expect(notes.every((n) => n.text.endsWith('· UNVERIFIED'))).toBe(true)
  })

  it('labels the package territory on the map', () => {
    const tm = buildTerritories(buildModel(unverifiedFixtureDoc()))
    const pkgs = tm.territories.filter((t) => t.kind === 'package')
    expect(pkgs.length).toBe(2)
    expect(pkgs.every((t) => t.label.endsWith('· unverified'))).toBe(true)
  })

  it('ranks invalid above unverified for a package', () => {
    expect(packageFlag([{ provenance: 'verified' }, { provenance: 'unverified' }])).toBe('UNVERIFIED')
    expect(packageFlag([{ provenance: 'unverified' }, { provenance: 'invalid' }])).toBe('INVALID')
    expect(packageFlag([{ provenance: 'verified' }])).toBeNull()
  })
})
