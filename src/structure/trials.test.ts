import { expect, test } from 'vitest'
import { DEFAULT, PRESETS, WITHIN, type BayDesign } from '../model/params'
import { readDesign } from '../model/store'
import { analyse } from './analyse'
import { judgeChurch } from './church'
import { making, pierCore } from './core'
import { heldStone } from './hidden.materials'
import { bendingLimit } from './section'
import { movement, pullOf, roofBurns, senses, softens, trials } from './trials'

const TIED = { pierCore: 'tendons', vaultCore: 'tendons', flyerCore: 'tendons', buttressCore: 'tendons', towerCore: 'tendons' } as const
const of = (d: BayDesign, id: string) => trials(d).find(t => t.id === id)!

test('a church that is asked for nothing is judged as before', () => {
  for (const p of PRESETS) { expect(trials(p.design)).toEqual([]); expect(analyse(p.design, 0)).toEqual(analyse(p.design)) }
  expect(analyse({ ...DEFAULT, squeeze: 4, hiddenSteel: 'stainless', quake: 40, fireFor: 200, lasts: 900 })).toEqual(analyse(DEFAULT))
})
test('tendons let stone bend where nothing presses on it, and too hard a squeeze uses it up', () => {
  const c = pierCore({ ...DEFAULT, ...TIED }, 1.5)!, loose = { ...c.cut, squeeze: 0 }
  expect(bendingLimit(c.cut, c.mat)(0)).toBeGreaterThan(1e5); expect(bendingLimit(loose, c.mat)(0)).toBeLessThan(1)
  // Rectangle of pressed stone by hand: M = P d/2 (1 - P / (fc b d)).
  const fc = heldStone('limestone').comp * 1e6, P = 2e6 * 1 * 2, box = { ...c.cut, shape: 'box' as const, d: 2, b: 1, squeeze: 2 }
  expect(bendingLimit(box, heldStone('limestone'))(0) / (P * (1 - P / (fc * 2)))).toBeCloseTo(1, 2)
  expect(bendingLimit({ ...box, squeeze: 11.4 }, c.mat)(0)).toBeLessThan(bendingLimit(box, c.mat)(0) / 5)
})
test('a church held by tendons stands, is all stone, and is set by crane', () => {
  const d = { ...DEFAULT, ...TIED }; expect(judgeChurch(d, null).status).toBe('stands')
  expect(making(d).core).toBe(0); expect(making(d).stone).toBeCloseTo(making(DEFAULT).stone); expect(making(d).blocks).toBe(0); expect(making(d).pieces).toBeGreaterThan(20)
  expect(JSON.stringify(judgeChurch(d, null).checks)).not.toMatch(/\bbars\b|\bcore\b/)
})
test('plain stone falls in about the shaking that felled it in a published study, and bearings save it', () => {
  const at = (quake: number, more: Partial<BayDesign> = {}) => of({ ...DEFAULT, quake, ...more }, 'quake')
  expect(at(5).status).toBe('stands'); expect(at(20).status).toBe('fails'); expect(at(20, { foundation: 'isolated' }).status).toBe('stands')
  expect(at(10, TIED).safety).toBeGreaterThan(at(10).safety)
  for (const k of [{}, TIED, WITHIN]) expect(at(30, k).safety).toBeLessThanOrEqual(at(10, k).safety)
  const p = pullOf({ ...DEFAULT, quake: 30, foundation: 'isolated' }, 35); expect(p.moves).toBeGreaterThan(0.05); expect(p.moves).toBeLessThan(0.7)
})
test('fire, the years and heat each give way to their own remedy', () => {
  const d: BayDesign = { ...DEFAULT, ...TIED, fireFor: 120, lasts: 300 }
  expect(of(d, 'fire').status).not.toBe('stands'); expect(of({ ...d, roofGuard: 'divided' }, 'fire').status).toBe('stands')
  expect(of(d, 'years').status).toBe('fails'); expect(of({ ...d, hiddenSteel: 'stainless' }, 'years').status).toBe('stands'); expect(of({ ...DEFAULT, lasts: 300 }, 'years').status).toBe('stands')
  expect(of(d, 'movement').status).toBe('fails'); expect(of({ ...d, moveJoints: 'hidden' }, 'movement').status).toBe('stands'); expect(of({ ...DEFAULT, lasts: 300 }, 'movement')).toBeUndefined()
  expect(softens()).toBeGreaterThan(8); expect(softens()).toBeLessThan(25); expect(roofBurns({ ...DEFAULT, roofFrame: 'steel' })).toBeLessThan(roofBurns(DEFAULT)); expect(movement(DEFAULT, 100)).toBeCloseTo(24)
})
test('white glass lets in more light than blue', () => { expect(senses({ ...DEFAULT, glass: 'grisaille' }).daylight).toBeGreaterThan(2 * senses(DEFAULT).daylight) })
test('the new choices are read back from a file, and nonsense is not', () => {
  const d = { ...DEFAULT, ...TIED, pierStone: 'granite' as const, foundation: 'isolated' as const, squeeze: 3, quake: 25 }
  expect(readDesign(JSON.parse(JSON.stringify(d)))).toEqual(d); expect(readDesign({ ...d, pierCore: 'string', quake: 9999 })).toMatchObject({ pierCore: 'solid', quake: 120 })
})
