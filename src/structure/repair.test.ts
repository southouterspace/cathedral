import { expect, test } from 'vitest'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { analyse } from './analyse'
import { repair } from './repair'

const weak: Record<string, Partial<BayDesign>> = {
  'a thin pier': { pierDiameter: 1.6, pierShafts: 0 }, 'no flyers': { flyerTiers: 0 }, 'an oak buttress': { buttressStone: 'oak', buttressDepth: 10 }, 'a thin buttress': { buttressDepth: 4 },
  'footings on clay': { soil: 'clay', footingSpread: 1 }, 'thin ribs': { ribDepth: 0.3, webThickness: 0.3 }, 'thin flyers': { flyerDepth: 1, flyerWidth: 1.5 }, 'a great storm': { wind: 260 },
}
for (const [name, p] of Object.entries(weak)) test(`makes the whole bay sound with ${name}`, () => {
  const d = { ...DEFAULT, ...p }, r = repair(d)
  expect(analyse(d).status).not.toBe('stands')
  expect(analyse(r.design).checks.filter(c => c.status !== 'stands')).toEqual([])
  // The shape of the building, its ground and its weather are the player's.
  for (const k of ['scheme', 'naveSpan', 'aisleSpan', 'bayLength', 'vaultHeight', 'arcadeShare', 'triforiumShare', 'figureMid', 'vaultRise', 'windowWidth', 'soil', 'wind'] as const) expect(r.design[k]).toBe(d[k])
})
test('mends Beauvais', () => expect(repair(PRESETS[3].design).sound).toBe(true))
test('leaves a sound bay alone', () => expect(repair(DEFAULT)).toMatchObject({ changed: [], sound: true }))
test('says why a part is at risk', () => {
  const pier = analyse(PRESETS[3].design).checks.find(c => c.part === 'pier')!
  expect(pier.status).toBe('risk'); expect(pier.why).not.toMatch(/well under/)
})
