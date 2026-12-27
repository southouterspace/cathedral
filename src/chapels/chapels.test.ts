import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { packShape } from '../build/pack'
import { surfaces } from '../build/surfaces'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { readSaints, standing, writeSaints } from '../model/saints'
import { CHAPELS_DEFAULT, fitOf, FIT_DEFAULT, numbered, readChapels, SPAN, type ChapelsDesign, type Fit } from './design'
import { headOf, riseOf } from './fit'
import { missing } from './room'

const fitted = (d: BayDesign, c: Partial<ChapelsDesign> = {}): BayDesign => ({ ...d, chapels: { ...CHAPELS_DEFAULT, ...c } })
const deep = { ...DEFAULT, chapelDepth: 2.4 }

describe('the choices', () => {
  it('survive being saved, and mend what makes no sense', () => {
    const c: ChapelsDesign = { ...CHAPELS_DEFAULT, back: 'gold', width: 1.2, alone: { 1: { statues: 'cut', gable: 2 } } }
    expect(readChapels(JSON.parse(JSON.stringify(c)))).toEqual(c); expect(readChapels(null)).toEqual(CHAPELS_DEFAULT)
    expect(readChapels({ width: 99, head: 'square', shafts: 1.4, alone: { x: { tomb: 'no' }, 2: { gable: -4 }, 3: 'no' } })).toEqual({ ...CHAPELS_DEFAULT, width: SPAN.width[1], alone: { 2: { gable: 0 } } })
  })
  it('number the chapels from Our Lady outwards', () => { expect(numbered(7)).toEqual([6, 4, 2, 1, 3, 5, 7]); expect(fitOf({ ...CHAPELS_DEFAULT, alone: { 2: { tomb: 'no' } } }, 2)).toEqual({ ...FIT_DEFAULT, tomb: 'no' }) })
})

it('draws every arch from one springing to the other, without crossing itself', () => {
  for (const head of ['round', 'pointed', 'cusped'] as const) {
    const p = headOf(head, 0.5, 2, 1), top = Math.max(...p.map(q => q[1]))
    expect(p[0][0]).toBeCloseTo(0.5); expect(p.at(-1)![0]).toBeCloseTo(1.5); expect(p[0][1]).toBeCloseTo(2); expect(top).toBeCloseTo(2 + riseOf(head, 0.5), 1)
    for (const [z, y] of p) { expect(y).toBeGreaterThan(1.999); expect(Math.abs(z - 1)).toBeLessThan(0.501) }
  }
})

const variants: [string, BayDesign][] = [
  ...PRESETS.map(p => [p.id, fitted(p.design)] as [string, BayDesign]), ['deep, with tombs', fitted(deep)],
  ...([{ statues: 'cut', head: 'pointed', back: 'blue' }, { statues: 'none', arcade: 'no' }, { head: 'round', gable: 0, shafts: 0, back: 'gold' }, { width: 1.5, height: 5, depth: 0.7, foot: 3.2, gable: 2, shafts: 3 }, { width: 0.7, height: 2.2, foot: 1.2, arcade: 'no', piscina: 'no' }] as Partial<Fit>[]).map(f => [JSON.stringify(f), fitted(deep, f)] as [string, BayDesign]),
]
describe.each(variants)('chapels: %s', (_, d) => {
  const b = build(d, 'church', 0), p = b.groups.apse.pieces
  it('are made of sound stone', () => {
    for (const q of p) for (const k of ['position', 'normal']) { const a = q.geometry.attributes[k].array; expect(a.every(Number.isFinite), q.part + q.finish + k).toBe(true) }
    for (const q of p) { const n = q.geometry.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) expect.fail(q.part + q.finish) }
  })
  it('never cut through to the open air', () => {
    // Nothing of a niche reaches the outer face of its wall except the wall itself.
    const l = b.plan, wall = p.find(q => q.part === 'chapel' && q.finish === 'dressed')!; wall.geometry.computeBoundingBox()
    expect(wall.geometry.boundingBox!.max.x).toBeLessThan(l.ring + 0.55 + l.straight + l.chapelR + 1.8)
  })
})

describe('the saints on the walls', () => {
  const d = fitted(DEFAULT), b = build(d, 'church', 0), all = standing(b.niches, d), mine = all.filter(s => s.niche.role === 'saint')
  it('stand in pairs that face each other', () => {
    expect(mine).toHaveLength(14); expect(new Set(mine.map(s => s.id)).size).toBe(14)
    expect(mine.slice(0, 2).map(s => [s.where, s.who])).toEqual([['Lady chapel, south wall', 'isaiah'], ['Lady chapel, north wall', 'david']])
    const [s, n] = mine.map(x => x.niche); expect(s.x).toBeGreaterThan(0); expect(n.x).toBeCloseTo(-s.x); expect(n.z).toBeCloseTo(s.z)
    // Turned towards the middle of the chapel: x falls for the one in the south.
    expect(Math.cos(s.turn)).toBeCloseTo(-1); expect(Math.cos(n.turn)).toBeCloseTo(1)
  })
  it('can be chosen one by one, and so can the saint over an altar', () => {
    for (const s of [mine[3], all.find(x => x.niche.role === 'altar')!]) {
      const own = new Map([[s.id, { who: 'francis' }]]), now = standing(b.niches, { ...d, saints: writeSaints(readSaints(writeSaints(own))) })
      expect(now.find(x => x.id === s.id)!.who).toBe('francis')
    }
  })
})

it('one chapel can be shaped alone, and the vaults over the apse stay one', () => {
  const d = fitted(DEFAULT, { alone: { 1: { statues: 'none' }, 4: { back: 'gold' } } }), b = build(d, 'church', 0), sets = Object.keys(b.groups).filter(k => /^apse( \d+)?$/.test(k))
  expect(sets).toHaveLength(3); expect(sets.map(k => b.groups[k].at.length)).toEqual([5, 1, 1]); expect(b.niches.filter(n => n.role === 'saint')).toHaveLength(12)
  const list = (x: BayDesign) => { const c = build(x, 'church', 0); return surfaces(x, { scope: 'church', dims: c.dims, places: Object.fromEntries(Object.entries(c.groups).map(([k, g]) => [k, g.at])) }).map(s => s.id) }
  expect(list(d)).toEqual(list(DEFAULT))
})

it('leaves the church as it was until it is asked for', () => {
  const s = packShape(DEFAULT, 'church', 3); expect(s.niches.some(n => n.role === 'saint')).toBe(false); expect(Object.keys(s.stone).some(k => /^apse \d/.test(k))).toBe(false)
})

it('says what has no room', () => {
  expect(missing(lay(DEFAULT), CHAPELS_DEFAULT).join()).toMatch(/tomb/); expect(missing(lay(deep), CHAPELS_DEFAULT)).toEqual([])
  expect(missing(lay({ ...DEFAULT, chapelDepth: 0.4 }), CHAPELS_DEFAULT).join()).toMatch(/too short/); expect(missing(lay({ ...DEFAULT, chapelDepth: 0 }), CHAPELS_DEFAULT)).toEqual([])
})
