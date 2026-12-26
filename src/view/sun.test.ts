import { expect, test } from 'vitest'
import { sunDirection } from './sun'
const alt = (month: number, day: number, hour: number) => (Math.asin(sunDirection({ place: 'chartres', month, day, hour }).y) * 180) / Math.PI
test('noon sun stands at 90 - latitude ± 23.4° at the solstices', () => {
  expect(alt(6, 21, 12)).toBeCloseTo(90 - 48.45 + 23.4, 0)
  expect(alt(12, 21, 12)).toBeCloseTo(90 - 48.45 - 23.4, 0)
})
test('it rises in the east (-z, the altar end) and sets in the west', () => {
  expect(sunDirection({ place: 'rome', month: 3, day: 21, hour: 7 }).z).toBeLessThan(-0.9)
  expect(sunDirection({ place: 'rome', month: 3, day: 21, hour: 17 }).z).toBeGreaterThan(0.9)
})
