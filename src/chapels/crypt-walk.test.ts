import { describe, expect, it } from 'vitest'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { tread, type Tread } from '../heights/tread'
import { has, kinds, under, walk } from './crypts'

describe('a crypt', () => {
  it.each(has.filter(h => h[2] !== 'ring'))('can be entered by either stair, and left by the other: %s', (_, x, k) => {
    const d = under(x, k), c = lay(d).crypt!, [a, b] = c.wells.map(w => (w.x0 + w.x1) / 2), top = c.wells[0].z1 + 0.6, foot = k === 'hall' ? c.west - 0.5 * c.long : (c.west + c.east) / 2
    const inner = k === 'hall' ? [[a, foot], [0, foot], [0, c.altar + 1.2], [0, foot], [b, foot]] : [[a, foot], [0, foot], [b, foot]]
    const r = walk(d, [[a, top], [a, c.wells[0].z0 - 0.1], ...inner, [b, c.wells[0].z0 - 0.1], [b, top]] as [number, number][])
    expect(r.stuck).toBe(''); expect(Math.min(...r.levels)).toBeCloseTo(c.floor, 1); expect(r.at.y).toBeCloseTo(0, 1); expect(r.leap).toBeLessThan(0.4)
  }, 60000)
  it('has a choir above it that can be walked up to, as far as the altar', () => {
    const d = under(DEFAULT, 'hall'), l = lay(d), c = l.crypt!, r = walk(d, [[0, 0], [0, c.front - 0.6], [1.2, c.front - 3]]); expect(r.stuck).toBe(''); expect(r.at.y).toBeCloseTo(c.raise, 1); expect(r.leap).toBeLessThan(0.4)
  }, 60000)
  it('lets nobody fall from the raised choir or into a stair', () => {
    for (const k of kinds) {
      const d = under(DEFAULT, k), s = packShape(d, 'church', 1), floor = packDouble(d, 'church', 1).ground, c = s.plan.crypt!, starts: [number, number, number][] = [[0, c.raise, c.front - 1], [0, c.raise, c.front - 8], [3, 0, 0], [-3, 0, 0], [0, c.floor, k === 'hall' ? c.west - 0.5 * c.long : (c.west + c.east) / 2]]
      if (k === 'ring') starts.splice(4, 1, [(c.ring!.ri + c.ring!.ro) / 2, c.floor, c.west - 3], [c.ring!.ro - 1.2, 0, -5])
      for (const [x, y, z] of starts) for (let a = 0; a < 6.28; a += 0.21) {
        let at: Tread = { x, y, z, turn: 0, dark: false }
        for (let i = 0; i < 220; i++) { const q = tread(s, floor, at, Math.cos(a) * 0.08, Math.sin(a) * 0.08); if (Math.abs(q.y - at.y) > 0.4) throw new Error(`${k}: from ${[x, y, z]} towards ${a.toFixed(2)}, leapt ${at.y.toFixed(2)} to ${q.y.toFixed(2)} at ${q.x.toFixed(2)}, ${q.z.toFixed(2)}`); at = q }
      }
    }
  }, 90000)
})
