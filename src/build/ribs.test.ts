import { expect, it } from 'vitest'
import { CHAPELS_DEFAULT } from '../chapels/design'
import { MASONRY_DEFAULT } from '../masonry/design'
import { DEFAULT, type BayDesign } from '../model/params'
import { build } from './church'
import type { Vec3 } from './mesh'

const small = { ...DEFAULT, naveBays: 2, choirBays: 2, transeptBays: 1 }
const churches: [string, BayDesign][] = [['plain', small], ['cut stone by stone, with side chapels', { ...small, masonry: MASONRY_DEFAULT, chapels: { ...CHAPELS_DEFAULT, side: 'both' } }], ['with a dome', { ...small, dome: 'yes' }]]

it.each(churches)('hangs every rib below its vault, where it is seen from the floor: %s', (_, d) => {
  const b = build(d, 'church', 5), g = b.dims, l = b.plan, z = l.corner + g.L / 2, ax = g.a + g.tw / 2 + g.aisleHalf + 0.05, B = l.beside
  const under: [string, number, number][] = [
    ['rib of the nave', g.va * 0.5, z + g.vb * 0.5], ['arch across the nave', g.va * 0.4, l.corner + g.L + 0.06], ['rib of the aisle', ax + g.aisleHalf * 0.5, z + g.vb * 0.5], ['arch across the aisle', ax + g.aisleHalf * 0.4, l.corner + g.L + 0.06],
    ['great arch', g.va * 0.4, g.a + 0.06], ...(d.dome === 'yes' ? [] : [['rib of the crossing', g.va * 0.5, g.va * 0.5 + 0.06] as [string, number, number]]), ...(B ? [['rib of a side chapel', (B.x0 + B.x1) / 2 + 0.35, -l.corner - g.L * 1.5 + (0.35 * B.half) / ((B.x1 - B.x0) / 2)] as [string, number, number]] : []),
  ]
  // What an eye on the floor meets first when it looks straight up, and which way that stone faces.
  const first = under.map(() => ({ y: 1e9, down: false, web: true }))
  for (const s of Object.values(b.groups)) for (const at of s!.at) for (const p of s!.pieces) {
    const P = p.geometry.attributes.position.array, I = p.geometry.index!.array, c = Math.cos(at.turn), n = Math.sin(at.turn), v = (i: number): Vec3 => { const x = P[i * 3], w = P[i * 3 + 2]; return [at.x + x * c + w * n, P[i * 3 + 1], at.z + w * c - x * n] }
    for (let t = 0; t < I.length; t += 3) {
      const A = v(I[t]), C = v(I[t + 1]), E = v(I[t + 2]); if (Math.max(A[1], C[1], E[1]) < 4) continue
      under.forEach(([, x, w], k) => {
        const e = (a: Vec3, q: Vec3) => (q[0] - a[0]) * (w - a[2]) - (q[2] - a[2]) * (x - a[0]), q = [e(A, C), e(C, E), e(E, A)]; if (!(q.every(r => r > 0) || q.every(r => r < 0))) return
        const y = (q[1] * A[1] + q[2] * C[1] + q[0] * E[1]) / (q[0] + q[1] + q[2]); if (y < first[k].y) first[k] = { y, down: q[0] > 0, web: p.finish === 'web' }
      })
    }
  }
  first.forEach((h, k) => expect({ at: under[k][0], ...h, y: 0 }).toEqual({ at: under[k][0], y: 0, down: true, web: false }))
})
