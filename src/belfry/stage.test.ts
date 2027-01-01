import { expect, test } from 'vitest'
import { buildBelfry, edgeOf, profile } from './build'
import { BELFRY_DEFAULT, readBelfry, type BelfryDesign } from './design'
import { layout } from './layout'
import { castRing, SHAPES } from './ring'
import { crownOf, openingsOf, STAGE_CHOICES, STAGE_DEFAULT, STAGE_KEYS, STAGE_RANGE, stageAt, stagesOf, type Stage } from './stage'
import { HEIGHTS_DEFAULT } from '../heights/design'
import { belfryTowers } from '../build/front'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT } from '../model/params'
import { judgeChurch, withStage } from '../structure/church'

const with_ = (p: Partial<BelfryDesign>): BelfryDesign => ({ ...BELFRY_DEFAULT, ...p })

test('openings keep within their face and apart from each other, whatever is asked', () => {
  for (const rows of [1, 2, 3]) for (const openWide of STAGE_RANGE.openWide.slice(0, 2)) for (const openTall of STAGE_RANGE.openTall.slice(0, 2)) for (const sharp of [1, 2.4]) for (const count of [1, 2, 6]) for (const free of [2.9, Infinity]) {
    const s = { ...STAGE_DEFAULT, rows, openWide, openTall, sharp }, list = openingsOf(s, count, 40, 70, 4.4, free); expect(list).toHaveLength(rows)
    list.forEach((o, i) => {
      expect(o.sill).toBeGreaterThan(i ? list[i - 1].spring + list[i - 1].rise : 40); expect(o.spring).toBeGreaterThan(o.sill); expect(o.spring + o.rise).toBeLessThan(70)
      expect(o.at.at(-1)! + o.width / 2).toBeLessThan(Math.min(free, 4.4)); for (let k = 1; k < count; k++) expect(o.at[k] - o.at[k - 1]).toBeGreaterThan(o.width)
    })
  }
})

test('every kind of top and opening is built whole, with a stair and without', () => {
  const tries: Partial<Stage>[] = [...Object.entries(STAGE_CHOICES).flatMap(([k, v]) => v.map(x => ({ [k]: x }))), { rows: 3, rolls: 0, lights: 4, top: 'openwork', lantern: 0.5 }, { buttress: 0, lights: 1, cusps: 'no', lantern: 0 }, { spireShare: 0.3, top: 'saddle', hood: 'gable' }, { lucarnes: 4, spireWide: 0.5 }]
  // All that go without a stair first, then all with one: only the towers change from one to the next, and the rest of the church is remembered.
  const order = [...tries.keys()].sort((a, b) => (a % 2) - (b % 2) || a - b); expect(order).toHaveLength(tries.length)
  for (const i of order) {
    const t = tries[i]
    const d = withStage({ ...DEFAULT, ...(i % 2 ? { heights: HEIGHTS_DEFAULT } : {}) }, with_(t)), s = packShape(d, 'church', 1, true).stone['west front']
    expect(s.pos.every(Number.isFinite), JSON.stringify(t)).toBe(true); expect(s.nor.every(Number.isFinite), JSON.stringify(t)).toBe(true)
    for (let k = 0; k < s.nor.length; k += 3) if (Math.hypot(s.nor[k], s.nor[k + 1], s.nor[k + 2]) < 0.5) throw new Error(`a corner without a way to face: ${JSON.stringify(t)}`)
  }
}, 240000)

test('one tower may differ from the other, and the light knows it too', () => {
  const b = with_({ north: { top: 'saddle', spireShare: 0.4 } }), d = withStage(DEFAULT, b), [north, south] = belfryTowers(d)
  expect(north.crown.kind).toBe('saddle'); expect(south.crown.kind).toBe('stone'); expect(north.spire).toBeLessThan(south.spire / 2)
  expect(stageAt(stagesOf(b), 'south').top).toBe('stone'); expect(packDouble(d, 'church', 1)).toBeTruthy()
})

test('lead weighs less than stone, and openwork less than a closed spire', () => {
  const w = (top: Stage['top']) => crownOf({ ...STAGE_DEFAULT, top }, 40, 4.4, 3.6, 2300).weight
  expect(w('lead')).toBeLessThan(w('stone') / 2); expect(w('openwork')).toBeLessThan(w('stone')); expect(w('flat')).toBe(0)
  const check = (p: Partial<BelfryDesign>) => judgeChurch(DEFAULT, with_(p)).checks.find(c => c.part === 'spire')
  expect(check({})!.label).toBe('Stone spires'); expect(check({ top: 'lead' })!.label).toBe('Spires of oak and lead'); expect(check({ top: 'flat' })).toBeUndefined()
  // The worse of the two towers is told of.
  expect(check({ north: { spireWide: 0.5 } })!.safety).toBeLessThan(check({})!.safety)
})

test('each bell may be shaped, hung and placed by itself', () => {
  const t = belfryTowers(withStage(DEFAULT, BELFRY_DEFAULT)), d = with_({ place: 'south', bells: [{ shape: 'beehive' }, { hanging: 'still', tower: 'north' }, { x: 0.4, z: -0.3, tier: 2, way: 'x' }] }), ring = castRing(d), frames = layout(d, t), seats = frames.flatMap(f => f.seats)
  expect(ring[0].mass / castRing(BELFRY_DEFAULT)[0].mass).toBeCloseTo(SHAPES.beehive.weight); expect(ring[0].hz).toBe(castRing(BELFRY_DEFAULT)[0].hz)
  const at = (i: number) => seats.find(s => s.bell.index === i)!, south = frames.find(f => f.tower.id === 'south')!
  expect(frames.find(f => f.tower.id === 'north')!.seats.map(s => s.bell.index)).toEqual([1]); expect(at(1).hang.most).toBe(0); expect(at(0).hang.most).toBeGreaterThan(0)
  expect([at(2).x - south.tower.x, at(2).z - south.tower.z, at(2).way]).toEqual([expect.closeTo(0.4), expect.closeTo(-0.3), 'x'])
  // Two bells set in one place are seen to clash.
  expect(layout(with_({ place: 'south', count: 2, bells: [{ x: 0, z: 0, tier: 0 }, { x: 0, z: 0, tier: 0 }] }), t)[0].clash).toBe(1)
})

test('bells carry their letters, and boards their edges', () => {
  const t = belfryTowers(withStage(DEFAULT, BELFRY_DEFAULT)), size = (p: Partial<BelfryDesign>) => buildBelfry(with_({ count: 1, place: 'south', ...p }), t).bells[0].metal.idx.length
  expect(size({ bells: [{ text: 'Ave Maria' }] })).toBeGreaterThan(size({})); expect(size({ badge: 'none' })).toBeLessThan(size({}))
  for (const shape of ['beehive', 'sugarloaf', 'gothic'] as const) for (const rib of ['light', 'heavy'] as const) { const { outer, inner } = profile(rib, shape); expect(outer[0]).toEqual([0.5, 0]); for (const [r, y] of inner) { const k = outer.findIndex(q => q[1] >= y); if (k > 0) { const [a, b] = [outer[k - 1], outer[k]], out = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); expect(r, `${shape} ${y}`).toBeLessThan(out + 1e-6) } } }
  for (const e of ['plain', 'teeth', 'scallops', 'pierced'] as const) expect(edgeOf(e, 0.5).at(-1)).toEqual([-0.5, 0])
})

test('a stage read from a file is always whole', () => {
  const b = readBelfry({ top: 'glass', rows: 99, openWide: 'x', north: { top: 'lead', rows: 2, junk: 1 }, bells: [{ text: 'a'.repeat(500), x: 999, shape: 'cube' }, null], edge: 'teeth' })
  expect([b.top, b.rows, b.openWide, b.edge]).toEqual(['stone', 5, STAGE_DEFAULT.openWide, 'teeth']); expect(b.north).toEqual({ top: 'lead', rows: 2 }); expect(b.bells).toEqual([{ text: 'a'.repeat(90), x: 30 }, {}])
  for (const k of STAGE_KEYS) expect(b[k]).not.toBeUndefined()
})
