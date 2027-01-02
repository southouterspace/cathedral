import { expect, test } from 'vitest'
import { packShape, placeMatrix } from '../build/pack'
import { under } from '../chapels/crypts'
import { lay } from '../model/plan'
import { DEFAULT } from '../model/params'
import { fromFile, toFile } from '../model/store'
import { another, anotherLevel, baysAt, placed, DRAWINGS_DEFAULT, heightAt, met, metresAt, readDrawings, storeyAt, ways, type Cut } from './design'
import { slice, wraps, type Solid } from './slice'

const l = lay(DEFAULT), still = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
/** A box whose corners are numbered by their bits, with the sides that are asked for. */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, without = ''): Solid => {
  const sides: Record<string, number[]> = { west: [4, 5, 7, 6], east: [1, 0, 2, 3], south: [5, 1, 3, 7], north: [0, 4, 6, 2], top: [6, 7, 3, 2], foot: [0, 1, 5, 4] }
  return { pos: new Float32Array(Array.from({ length: 8 }, (_, i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]).flat()), idx: new Uint32Array(Object.entries(sides).filter(([k]) => k !== without).flatMap(([, [a, b, c, d]]) => [a, b, c, a, c, d])), at: still }
}
const X = [1, 0, 0] as const, Y = [0, 1, 0] as const, Z = [0, 0, 1] as const

test('a stone is filled where it is cut, also where it has no foot or stands within another', () => {
  for (const without of ['', 'foot', 'north']) {
    const f = slice([box(-1, 1, 0, 4, -1, 1, without)], [0, 0, -1], 0)
    expect(wraps(f, X, Y, [0.2, 0.1]), without).not.toBe(0); expect(wraps(f, X, Y, [-0.9, 3.9]), without).not.toBe(0); expect(wraps(f, X, Y, [1.1, 2]), without).toBe(0)
  }
  const two = slice([box(-1, 1, 0, 4, -1, 1), box(0, 3, 1, 2, -1, 1)], [0, 0, -1], 0)
  for (const p of [[-0.5, 1.5], [0.5, 1.5], [2.5, 1.5]] as const) expect(wraps(two, X, Y, p)).not.toBe(0)
  expect(wraps(two, X, Y, [2.5, 3])).toBe(0)
})
test('a roof that is a single skin does not fill the loft under it', () => {
  // Two slopes from the eaves to the ridge, seen from above, with nothing beneath.
  const roof: Solid = { pos: new Float32Array([-5, 0, 1, 0, 8, 1, 5, 0, 1, -5, 0, -1, 0, 8, -1, 5, 0, -1]), idx: new Uint32Array([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]), at: still }
  const f = slice([roof, box(-6, 6, -1, 0, -1, 1)], [0, 0, -1], 0), at = (x: number, y: number) => wraps(f, X, Y, [x, y])
  expect(at(0, 3)).toBe(0); expect(at(-2.5, 3.95)).not.toBe(0); expect(at(2.5, 3.95)).not.toBe(0); expect(at(0, -0.5)).not.toBe(0)
  expect(Math.sign(at(-2.5, 3.95)), 'a skin adds to the stone it lies on').toBe(Math.sign(at(0, -0.5)))
})
test('a cut beside a stone leaves it whole', () => { expect(slice([box(-1, 1, 0, 4, -1, 1)], [0, 0, -1], 5).idx.length).toBe(0) })

test('the cut stone of a bay is solid where the masons built and hollow where people walk', () => {
  const s = packShape(DEFAULT, 'bay', 3), g = s.dims, solids = Object.entries(s.stone).filter(([k]) => k !== 'end').map(([k, p]): Solid => ({ pos: p.pos, idx: p.idx, at: new Float32Array(s.places[k].flatMap(q => placeMatrix(q).elements)) }))
  const pier = s.places.frame[1].z, buttress = g.outer + g.bd * 0.5
  const floor = slice(solids, [0, -1, 0], -2), plan = (x: number, z: number) => wraps(floor, X, Z, [x, z]) !== 0
  expect(plan(g.a, pier)).toBe(true); expect(plan(buttress, pier), 'the buttress').toBe(true)
  expect(plan(0, pier)).toBe(false); expect(plan(g.a + g.A / 2, pier)).toBe(false); expect(plan(buttress, pier + g.L / 2)).toBe(false)
  const across = slice(solids, [0, 0, -1], -(pier + 0.02)), section = (x: number, y: number) => wraps(across, X, Y, [x, y]) !== 0
  expect(section(g.a, 2)).toBe(true); expect(section(buttress, 3), 'the buttress').toBe(true); expect(section(0, g.H * 0.5)).toBe(false); expect(section(g.a + g.A / 2, 2)).toBe(false)
})

test('a crypt is a room under the choir, and the floor over it is stone', () => {
  const s = packShape(under(DEFAULT, 'hall'), 'church', 1), c = s.plan.crypt!, p = s.stone.crypt, at = (c.west + c.east) / 2
  const f = slice([{ pos: p.pos, idx: p.idx, at: new Float32Array(s.places.crypt.flatMap(q => placeMatrix(q).elements)) }], [1, 0, 0], 0.01), stone = (y: number) => wraps(f, Y, Z, [y, at])
  expect(stone(c.floor + 1)).toBeLessThan(0); expect(stone(c.raise - 0.1)).toBeGreaterThan(0)
})

test('a cut keeps its place in the bay when the church grows', () => {
  const wide = lay({ ...DEFAULT, bayLength: DEFAULT.bayLength * 1.5, naveBays: 9 })
  for (const v of [-4.5, -2, -0.4, 0, 1, 1.5, 3.5]) expect(baysAt(metresAt(v, wide), wide)).toBeCloseTo(v, 6)
  expect(metresAt(3.5, wide)).toBeCloseTo(wide.corner + 1.5 * wide.g.L, 6)
  for (const v of [-3, 0, 0.3, 1.5, 3.2, 5, 6]) expect(storeyAt(heightAt(v, wide), wide)).toBeCloseTo(v, 6)
})
test('a drawing that looks east has the south at its right hand', () => { expect(ways(0)).toEqual({ look: [0, -1], right: [1, 0] }); expect(ways(90)).toEqual({ look: [1, 0], right: [0, 1] }) })
test('a cut is framed by what it goes through', () => {
  const nave = met(l, 0, metresAt(3.5, l), 0)!, whole = met(l, 0, 0, 90)!, arms = met(l, 0, 0, 0)!
  expect(nave.to).toBeCloseTo(l.g.outer + l.g.bd, 6); expect(nave.top).toBeLessThan(l.towerTop); expect(arms.to).toBeGreaterThan(l.south)
  expect(whole.to - whole.from).toBeGreaterThan(l.west + l.east); expect(met(l, 0, 500, 0)).toBeNull()
})
test('the words say what is cut', () => {
  const c = (x: number, z: number, turn: number): Cut => ({ id: 'q', x, z, turn })
  expect(placed(c(0, 3.5, 180), l)).toBe('Across the nave'); expect(placed(c(0, -3.5, 0), l)).toBe('Across the choir'); expect(placed(c(1.5, 0, 90), l)).toBe('Along the south aisle'); expect(placed(c(-3, 0, 270), l)).toBe('Across the north transept'); expect(placed(c(0, 3, 30), l)).toContain('Aslant')
})
test('another section or plan is never the one that is there', () => {
  let cuts = DRAWINGS_DEFAULT.cuts; for (let i = 0; i < 6; i++) cuts = [...cuts, another(cuts, cuts[cuts.length - 1], l, `n${i}`)]
  expect(new Set(cuts.map(c => `${c.x} ${c.z} ${c.turn}`)).size).toBe(9)
  let levels = DRAWINGS_DEFAULT.levels; for (let i = 0; i < 4; i++) levels = [...levels, anotherLevel(levels, l, `n${i}`)]
  expect(new Set(levels.map(v => v.y)).size).toBe(8)
})
test('drawings are kept in a file, and a damaged one is mended', async () => {
  const mine = { cuts: [{ id: 'mine', x: 0.5, z: -2.5, turn: 15, deep: 12, name: 'Through the stair' }], levels: [{ id: 'low', y: -3 }], white: true as const }
  expect(fromFile(await toFile('x', DEFAULT, { drawings: mine }).text())?.drawings).toEqual(mine)
  expect(readDrawings({ cuts: [{ id: 'a', x: 'b' }, { id: 'c', x: 0, z: 1e9, turn: 0 }, null], levels: 4 })).toEqual(DRAWINGS_DEFAULT)
  expect(readDrawings({ cuts: [{ id: 'a', x: 0, z: 1, turn: -90 }, { id: 'a', x: 1, z: 1, turn: 0 }] }).cuts).toEqual([{ id: 'a', x: 0, z: 1, turn: 270 }])
})
