import { describe, expect, it } from 'vitest'
import { lay } from '../model/plan'
import { all, fitted, walk } from './crypts'

describe('a crypt', () => {
  it.each(all.flatMap(([n, x]) => (['choir', 'whole'] as const).map(g => [`${n}, ${g}`, x, g] as const)))('of galleries can be walked from end to end, into every chapel: %s', (_, x, gallery) => {
    const d = fitted(x, { crypt: 'ring', gallery }), l = lay(d), c = l.crypt!, r = c.ring!, mid = (r.ri + r.ro) / 2, [a, b] = c.wells.map(w => (w.x0 + w.x1) / 2), [z0, z1] = [c.wells[0].z0, c.wells[0].z1]
    const at = (t: number, q: number): [number, number] => [Math.cos(t) * q, -l.east - Math.sin(t) * q], bend: [number, number][] = []; let t = 0
    for (const q of [...r.chapels].sort((p, q) => p.a - q.a)) { for (; t < q.a; t += 0.15) bend.push(at(t, mid)); bend.push(at(q.a, mid), at(q.a, q.mouth + 2), at(q.a, mid)) }
    for (; t < Math.PI; t += 0.15) bend.push(at(t, mid))
    const res = walk(d, [[a, z1 + 0.6], [a, z0 - 0.1], [a, c.west - 0.9], [mid, c.west - 3], [mid, -l.east], ...bend, [-mid, -l.east], [-mid, c.west - 3], [b, c.west - 0.9], [b, z0 - 0.1], [b, z1 + 0.6]])
    expect(res.stuck).toBe(''); expect(Math.min(...res.levels)).toBeCloseTo(c.floor, 1); expect(res.at.y).toBeCloseTo(0, 1); expect(res.leap).toBeLessThan(0.4)
    expect(r.chapels.map(q => q.a).some(q => Math.abs(q - Math.PI / 2) < 1e-6)).toBe(true); expect(r.ri).toBeGreaterThan(l.g.a + l.g.D * 0.75)
    // Whoever keeps to the ways stays inside the walls.
    for (const w of c.ways) if (w.k === 'strip' && w.a[1] < c.floor + 0.05 && w.b[1] < c.floor + 0.05 && w.a[2] < -l.east - 0.1) for (const [px, , pz] of [w.a, w.b]) expect(Math.hypot(px, pz + l.east) + 0.2).toBeLessThan(r.ro + 1)
  }, 60000)
})
