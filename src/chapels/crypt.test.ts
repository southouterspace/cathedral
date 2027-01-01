import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { packShape } from '../build/pack'
import { surfaces } from '../build/surfaces'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { CHAPELS_DEFAULT } from './design'
import { missing } from './room'
import { layCrypt, pits } from './crypt'
import { HEIGHTS_DEFAULT } from '../heights/design'
import { all, fitted, has, kinds, under } from './crypts'

describe('a crypt', () => {
  it('fits every starting church, or says why not', () => {
    for (const [n, x] of all) for (const k of kinds) { const l = lay(under(x, k)), c = layCrypt(under(x, k), l); if (typeof c === 'string') expect(missing(l, CHAPELS_DEFAULT, c)[0]).toBe(c); else expect(c?.kind, n).toBe(k) }
    expect(has.length).toBeGreaterThan(all.length * 3 - 2); expect(lay(fitted(DEFAULT)).crypt).toBeNull()
  })
  it.each(has)('is sound stone, and its columns bear their load: %s', (_, x, k) => {
    const d = under(x, k), b = build(d, 'church', 0), c = b.plan.crypt!; expect(b.groups.crypt.at).toHaveLength(1)
    for (const q of b.groups.crypt.pieces) { const n = q.geometry.attributes.normal.array; expect(q.geometry.attributes.position.array.every(Number.isFinite), q.part).toBe(true); for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) throw new Error(q.part + q.finish) }
    expect(c.crown - c.floor).toBeGreaterThan(2.2)
  }, 60000)
  it('faces every stone of its arches into the room', () => {
    // Under the crown of the arches nothing looks up but the floor, the altars and the ledges below the springing.
    const b = build(under(DEFAULT, 'ring'), 'church', 1), c = b.plan.crypt!, q = b.groups.crypt.pieces.filter(p => p.part === 'crypt' && p.finish === 'dressed'); let down = 0
    for (const { geometry } of q) { const p = geometry.attributes.position.array, n = geometry.attributes.normal.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < c.crown && p[i + 1] > c.ring!.spring + 0.8 && Math.abs(p[i + 2] - c.wells[0].z0) > 8) { expect(n[i + 1]).toBeLessThan(0.5); if (n[i + 1] < -0.8) down++ } }
    expect(down).toBeGreaterThan(50)
  })
  it('lays no mosaic over a stair in the aisle', () => {
    const d = fitted(DEFAULT, { crypt: 'ring', gallery: 'whole' }), b = build(d, 'church', 0), f = surfaces(d, { scope: 'church', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }).filter(s => s.id.startsWith('floor aisle')); expect(f).toHaveLength(2); for (const s of f) { expect(s.holes).toHaveLength(1); for (const [u, v] of s.holes![0]) for (const t of [u, v]) { expect(t).toBeGreaterThan(0); expect(t).toBeLessThan(1) } }
  })
  it('stands beside the ways to the heights without disturbing them', () => {
    const high = packShape({ ...DEFAULT, heights: HEIGHTS_DEFAULT }, 'church', 1).upper!, both = packShape(under(DEFAULT, 'hall', { heights: HEIGHTS_DEFAULT }), 'church', 1).upper!, low = packShape(under(DEFAULT, 'hall'), 'church', 1).upper!
    expect(both.ways.length).toBe(high.ways.length + low.ways.length); expect(both.climb).toEqual(high.climb); expect(low.high).toBe(false); expect(packShape(fitted(DEFAULT), 'church', 1).upper).toBeUndefined()
  })
  it('opens the ground over itself, and nowhere outside the choir', () => { for (const [, x, k] of has) { const l = lay(under(x, k)); for (const [px, pz] of pits(l.crypt!, l).flat()) { expect(Math.abs(px)).toBeLessThan(k === 'ring' ? l.corner - 2 : l.g.a + 0.5); expect(pz).toBeLessThan(0); expect(pz).toBeGreaterThan(-l.east - l.ring) } } })
  it('raises the mosaic floor of the choir with the choir', () => {
    const b = build(under(DEFAULT, 'hall'), 'church', 0), f = surfaces(under(DEFAULT, 'hall'), { scope: 'church', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }).find(s => s.id === 'floor choir')!; expect(f.pos[1]).toBeCloseTo(b.plan.crypt!.raise, 1)
  })
})
