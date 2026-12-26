import { expect, test } from 'vitest'
import { MODERN_DEFAULT, MODERN_PRESETS } from './design'
import { readModern } from './read'

test('every preset comes back from a file as it was', () => {
  for (const p of MODERN_PRESETS) expect(readModern(JSON.parse(JSON.stringify(p.design))), p.id).toEqual(p.design)
})
test('a damaged file cannot ask for the impossible', () => {
  const d = readModern({ bays: 1e9, naveSpan: -4, height: 'tall', archMaterial: 'cheese', forks: 40, isolated: 1 })!
  expect(d.bays).toBeLessThan(40); expect(d.naveSpan).toBeGreaterThan(0); expect(d.height).toBe(MODERN_DEFAULT.height); expect(d.archMaterial).toBe(MODERN_DEFAULT.archMaterial); expect(d.forks).toBe(3); expect(d.isolated).toBe(false)
  expect(readModern(null)).toBeUndefined()
})
