import { CELL, HALF } from './design'
import type { Site } from './site'

type V = [number, number, number]
/** Lines of equal height over the finished ground, one for every metre, as pairs of points. Every fifth is kept apart. */
export function contours(s: Site, y: number, reach = 150): { thin: number[]; bold: number[] } {
  const thin: number[] = [], bold: number[] = [], n = Math.floor((Math.min(HALF, reach) * 2) / CELL) + 1, at = (i: number) => i * CELL - Math.min(HALF, reach), h = new Float32Array(n * n), on = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = s.off(at(i), at(j)); on[j * n + i] = o > 0 ? 1 : 0; h[j * n + i] = s.earth(at(i), at(j), o) }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const k = j * n + i, c = [[i, j, h[k]], [i + 1, j, h[k + 1]], [i + 1, j + 1, h[k + n + 1]], [i, j + 1, h[k + n]]]; if (!(on[k] && on[k + 1] && on[k + n] && on[k + n + 1])) continue
    const lo = Math.min(c[0][2], c[1][2], c[2][2], c[3][2]), hi = Math.max(c[0][2], c[1][2], c[2][2], c[3][2])
    // Half a metre off, so that the level ground about the church is not itself a line.
    for (let v = Math.ceil(lo - 0.5); v + 0.5 <= hi; v++) {
      const cut: V[] = [], t = v + 0.5; for (let e = 0; e < 4; e++) { const p = c[e], q = c[(e + 1) % 4]; if (p[2] > t !== q[2] > t) { const f = (t - p[2]) / (q[2] - p[2]); cut.push([at(p[0]) + (q[0] - p[0]) * f * CELL, y, at(p[1]) + (q[1] - p[1]) * f * CELL]) } }
      for (let m = 0; m + 1 < cut.length; m += 2) (v % 5 ? thin : bold).push(...cut[m], ...cut[m + 1])
    }
  }
  return { thin, bold }
}
/** The ground cut through along a line: as it will lie, and as it was found beneath the church. */
export const profile = (s: Site, across: boolean, at: number, reach = 130) => (across ? profileAlong(s, [0, at], [1, 0], reach) : profileAlong(s, [at, 0], [0, 1], reach))
/** The same along a line that runs any way, through a point and along a direction on the ground. */
export function profileAlong(s: Site, through: readonly [number, number], way: readonly [number, number], reach = 130): { done: number[]; found: number[] } {
  const done: number[] = [], found: number[] = [], mid = through[0] * way[0] + through[1] * way[1], foot = [through[0] - way[0] * mid, through[1] - way[1] * mid], spot = (u: number): [number, number] => [foot[0] + way[0] * u, foot[1] + way[1] * u], P = (u: number, y: number): V => { const [x, z] = spot(u); return [x, y, z] }
  for (let u = -reach; u < reach; u += 1) {
    const a = spot(u), b = spot(u + 1), out = s.outside(...a) && s.outside(...b)
    if (out) done.push(...P(u, s.height(...a)), ...P(u + 1, s.height(...b)))
    if (!out || Math.abs(s.natural(...a) - s.height(...a)) > 0.15) if (Math.round(u) % 2 === 0) found.push(...P(u, s.natural(...a)), ...P(u + 1, s.natural(...b)))
  }
  return { done, found }
}
