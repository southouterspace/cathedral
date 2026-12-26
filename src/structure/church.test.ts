import { expect, test } from 'vitest'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { analyse } from './analyse'
import { analyseChurch, churchChecks } from './church'
import { repair } from './repair'

const safe = (p: Partial<BayDesign>, part: string) => churchChecks({ ...DEFAULT, ...p }).checks.find(c => c.part === part)!.safety

test('the towers, spires and crossing of every scheme stand as it was built', () => {
  for (const { id, design } of PRESETS) for (const c of churchChecks(design).checks) expect(c.safety, `${id} ${c.part}`).toBeGreaterThan(1.5)
})
test('each one weakens as it ought to', () => {
  expect(safe({ towerHeight: 400 }, 'tower')).toBeLessThan(safe({}, 'tower')); expect(safe({ towerWall: 6 }, 'tower')).toBeGreaterThan(safe({ towerWall: 2 }, 'tower'))
  expect(safe({ spireHeight: 400 }, 'spire')).toBeLessThan(1); expect(safe({ flecheHeight: 300 }, 'fleche')).toBeLessThan(1)
  expect(safe({ crossingPier: 0.6 }, 'crossing')).toBeLessThan(1); expect(safe({ crossingPier: 2 }, 'crossing')).toBeGreaterThan(safe({}, 'crossing'))
  expect(safe({ wind: 220 }, 'spire')).toBeLessThan(safe({ wind: 100 }, 'spire'))
})
test('bells that swing ask more of the towers, and a low church has no spire to check', () => {
  const load = { tower: 'south', y: 55, dead: 1e5, pull: { x: 4e5, z: 0 }, beat: 0.5 }
  expect(churchChecks(DEFAULT, [load as never]).checks.find(c => c.part === 'tower')!.safety).toBeLessThan(safe({}, 'tower'))
  expect(churchChecks({ ...DEFAULT, spireHeight: 0, flecheHeight: 0 }).checks.map(c => c.part)).toEqual(['crossing', 'tower'])
})
test('the whole church is judged with its bays, and can be mended', () => {
  expect(analyseChurch(DEFAULT).checks.length).toBeGreaterThan(analyse(DEFAULT).checks.length)
  const r = repair({ ...DEFAULT, crossingPier: 0.6, spireHeight: 420 }, analyseChurch)
  expect(r.sound).toBe(true); expect(r.changed).toEqual(expect.arrayContaining(['crossingPier', 'spireHeight'])); expect(r.changed.length).toBeLessThan(5)
})
