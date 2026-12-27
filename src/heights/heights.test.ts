import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { packShape } from '../build/pack'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { HEIGHTS_DEFAULT, readHeights, SPAN, type HeightsDesign } from './design'
import { towerStair, transeptStair, ways } from './plan'
import { heightAt, HEAD, planVice } from './vice'
import { pace, upper, type Foot } from './walk'

const high = (d: BayDesign, h: Partial<HeightsDesign> = {}): BayDesign => ({ ...d, heights: { ...HEIGHTS_DEFAULT, ...h } })
const ALL = PRESETS.map(p => [p.id, high(p.design)] as const)
/** Walks through the given points with short paces, and says how far it came. */
function follow(d: BayDesign) {
  const l = lay(d), u = upper(d, l), c = u.climb!, foot: Foot = { x: c.points[1][0], y: 0, z: c.points[1][2] }
  for (let i = 2; i < c.points.length; i++) {
    const [x, y, z] = c.points[i]
    for (let n = 0; Math.hypot(x - foot.x, z - foot.z) > 0.06; n++) {
      const far = Math.hypot(x - foot.x, z - foot.z), s = Math.min(0.06, far) / far, q = pace(u.ways, foot, (x - foot.x) * s, (z - foot.z) * s)
      if (!q || n > 2000) return { at: i, of: c.points.length, foot, want: c.points[i], u }
      foot.x = q.x; foot.y = q.y; foot.z = q.z
    }
    if (Math.abs(foot.y - y) > 0.3) return { at: i, of: c.points.length, foot, want: c.points[i], u }
  }
  return { at: c.points.length, of: c.points.length, foot, want: null, u }
}

describe('stairs', () => {
  it('reach every door with even steps that a foot can use', () => {
    for (const sense of [1, -1] as const) for (const aim of [0.17, 0.19, 0.24]) {
      const v = planVice({ id: 'x', x: 0, z: 0, r: 0.85, sense, aim, doors: [{ y: -4, to: [0], id: 'a' }, { y: 0, to: [Math.PI], id: 'b' }, { y: 12.3, to: [-Math.PI / 2], id: 'c' }, { y: 33, to: [Math.PI, 0], id: 'd' }] })
      expect(v.doors).toHaveLength(4)
      expect(v.riser[0]).toBeGreaterThan(aim * 0.93); expect(v.riser[1]).toBeLessThan(aim * 1.07)
      v.doors.forEach((o, i) => { const u = (v.knots[i * 2].u + v.knots[i * 2 + 1].u) / 2; expect(heightAt(v, u)).toBeCloseTo(o.y); expect(Math.cos(v.doors[0].to + sense * u - o.to)).toBeCloseTo(1) })
      // Nobody strikes their head on the turn above.
      const end = v.knots.at(-1)!.u; for (let u = 0; u < end - Math.PI * 2; u += 0.1) expect(heightAt(v, u + Math.PI * 2) - heightAt(v, u)).toBeGreaterThan(HEAD - 0.01)
    }
  })
  it('are the size that was asked for', () => {
    const d = high(DEFAULT, { width: 0.9 }), l = lay(d), w = ways(d, l), t = transeptStair(d, l, w, 1)!
    expect(t.vice.r - t.vice.newel).toBeCloseTo(0.9)
  })
  it.each(ALL)('stand inside the stone of %s', (_, d) => {
    const l = lay(d), w = ways(d, l), t = towerStair(d, l, w, 1)
    if (t) for (const q of t.rooms) { expect(q.x1).toBeLessThanOrEqual(l.front + 1e-6); expect(q.z1).toBeLessThanOrEqual(l.towerOut + 1e-6) }
  })
})

describe('the way up', () => {
  it.each(ALL)('can be walked from the floor to the top in %s', (_, d) => {
    const r = follow(d); if (r.want) console.log(r.at, r.of, r.foot, r.want, r.u.missing)
    expect(r.at).toBe(r.of); expect(r.foot.y).toBeGreaterThan(lay(d).g.wallTop)
  })
  it('can be walked with every choice of stair', () => {
    for (const turn of ['clockwise', 'anticlockwise'] as const) for (const width of [SPAN.width[0], SPAN.width[1]]) for (const riser of [SPAN.riser[0], SPAN.riser[1]]) { const r = follow(high(DEFAULT, { turn, width, riser })); if (r.want) console.log(turn, width, riser, r.at, r.of, r.foot, r.want); expect(r.at).toBe(r.of) }
  })
  it('reaches the spire of the towers', () => { const d = high(DEFAULT), r = follow(d); expect(r.foot.y).toBeCloseTo(lay(d).towerTop); expect(r.u.missing).toEqual([]); expect(r.u.steps).toBeGreaterThan(250) })
  it('leaves out only what was not asked for', () => {
    for (const k of ['triforium', 'ledge', 'gutter', 'boards'] as const) { const r = follow(high(DEFAULT, { [k]: 'no' })); expect(r.at, k).toBe(r.of) }
  })
})

describe('the building', () => {
  it.each(ALL)('is whole in %s', (_, d) => {
    const s = packShape(d, 'church', 1)
    for (const [name, p] of Object.entries(s.stone)) {
      let bad = 0; for (const v of p.pos) if (!Number.isFinite(v)) bad++
      for (let i = 0; i < p.nor.length; i += 3) if (Math.abs(Math.hypot(p.nor[i], p.nor[i + 1], p.nor[i + 2]) - 1) > 0.02) bad++
      expect(bad, name).toBe(0)
    }
  }, 60000)
  it('is what it was where no way up is asked for', () => {
    const b = build(DEFAULT, 'church', 1, true); expect(b.groups.heights).toBeUndefined()
    expect(packShape(DEFAULT, 'church', 1).upper).toBeUndefined()
  })
})

it('reads a saved design whatever is in it', () => {
  expect(readHeights(null)).toEqual(HEIGHTS_DEFAULT)
  expect(readHeights({ width: 99, riser: 'x', turn: 'up', ledge: 'no' })).toEqual({ ...HEIGHTS_DEFAULT, width: SPAN.width[1], ledge: 'no' })
})
