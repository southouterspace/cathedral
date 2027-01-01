import { expect, test } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { belfryTowers } from './front'

test('both towers can hold bells, north to the north', () => {
  for (const d of [DEFAULT, ...PRESETS.map(p => ({ ...DEFAULT, ...p.design }))]) {
    const [north, south] = belfryTowers(d)
    expect(north.x).toBeLessThan(0); expect(south.x).toBe(-north.x)
    for (const t of [north, south]) {
      expect(t.inside).toBeGreaterThan(2); expect(t.height).toBeGreaterThanOrEqual(3); expect(t.top).toBeCloseTo(t.floor + t.height)
      for (const o of t.openings) { expect(o.sill).toBeGreaterThan(t.floor); expect(o.spring + o.rise).toBeLessThan(t.top); for (const c of o.at) expect(Math.abs(c) + o.width / 2).toBeLessThan(t.inside / 2 + t.wall) }
    }
  }
})
