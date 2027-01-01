import type { P2 } from '../build/mesh'
import { linesOf, type Stroke, type Tracery } from './design'
import { nook } from './library'
import { partsOf, turns, type Solved } from './solve'

/** What the hand needs: where a line lies, which one is under it, and the places it is drawn to. */
const TAU = Math.PI * 2, gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** A stroke as it lies after one turn of the wheel. In a mirror it bends the other way. */
export function moved(s: Stroke, f: (p: P2) => P2): Stroke {
  if (s.kind === 'circle') return { ...s, c: f(s.c) }
  const o = f([0, 0]), a = f([1, 0]), b = f([0, 1]), flip = (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) < 0
  return { ...s, a: f(s.a), b: f(s.b), bend: flip ? -s.bend : s.bend }
}
/** The whole line of a stroke, as points. */
export function pathOf(s: Stroke): P2[] {
  if (s.kind === 'circle') return Array.from({ length: 73 }, (_, i) => [s.c[0] + Math.cos((i / 72) * TAU) * s.r, s.c[1] + Math.sin((i / 72) * TAU) * s.r] as P2)
  return partsOf(s).flatMap(([a, m, b], k) => {
    const l = gap(a, b), h = ((m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0])) / l; if (Math.abs(h) < 1e-4) return k ? [b] : [a, b]
    const r = (l * l) / 8 / h + h / 2, t = (h - r) / h, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, c: P2 = [x + (m[0] - x) * t, y + (m[1] - y) * t], from = Math.atan2(a[1] - c[1], a[0] - c[0])
    let by = Math.atan2(b[1] - c[1], b[0] - c[0]) - from; const way = Math.atan2(m[1] - c[1], m[0] - c[0]) - from, pos = (v: number) => ((v % TAU) + TAU) % TAU
    by = pos(way) < pos(by) ? pos(by) : pos(by) - TAU
    return Array.from({ length: 33 }, (_, i) => [c[0] + Math.cos(from + (by * i) / 32) * Math.abs(r), c[1] + Math.sin(from + (by * i) / 32) * Math.abs(r)] as P2).slice(k ? 1 : 0)
  })
}
/** How far a point is from a line given as points. */
export function farFrom(p: P2, path: P2[]) {
  let d = Infinity
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], x = path[i][0] - a[0], y = path[i][1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); d = Math.min(d, Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t)) }
  return d
}
/** The stroke under the hand, and the same stroke as it lies there. */
export function strokeAt(t: Tracery, p: P2, near: number): { i: number; as: Stroke } | null {
  let best = near, hit: { i: number; as: Stroke } | null = null
  for (const [i, s] of t.strokes.entries()) for (const f of turns(t)) { const as = moved(s, f), d = farFrom(p, pathOf(as)); if (d < best - 1e-6) { best = d; hit = { i, as } } }
  return hit
}

export interface Spot { p: P2; why: string }
/** The places a point is drawn to: where lines meet first, then the middles of circles, then the axes and the rim. */
export function snapPoint(t: Tracery, s: Solved, p: P2, near: number): Spot {
  let best = near, out: Spot | null = null
  const take = (q: P2, why: string, pull = 1) => { const d = gap(p, q) / pull; if (d < best) { best = d; out = { p: q, why } } }
  take([0, 0], 'the middle', 1.3); for (const q of s.nodes) take(q, 'a crossing', 1.2)
  for (const l of linesOf(t)) if (l.kind === 'circle') for (const f of turns(t)) take(f(l.c), 'the middle of a circle', 1.1)
  if (out) return out
  const r = Math.hypot(...p), step = Math.PI / t.n, a = Math.round(Math.atan2(p[0], p[1]) / step) * step, u: P2 = [Math.sin(a), Math.cos(a)], far = p[0] * u[0] + p[1] * u[1], on = gap(p, [u[0] * far, u[1] * far]) < near, rim = Math.abs(r - 1) < near
  if (on && rim) return { p: u, why: 'the rim, on an axis' }
  if (on) return { p: [u[0] * far, u[1] * far], why: 'an axis' }
  if (rim) return { p: [p[0] / r, p[1] / r], why: 'the rim' }
  return { p, why: '' }
}
/** The sizes a circle is drawn to: one that is used already, one that passes through a crossing, or one that just touches. */
export function snapRadius(t: Tracery, s: Solved, c: P2, r: number, near: number): { r: number; why: string } {
  let best = near, out = { r, why: '' }
  const take = (v: number, why: string, pull = 1) => { const d = Math.abs(v - r) / pull; if (v > 0.02 && d < best) { best = d; out = { r: v, why } } }
  for (const l of linesOf(t)) if (l.kind === 'circle') { take(l.r, 'the same size again', 1.3); for (const f of turns(t)) { const d = gap(f(l.c), c); if (d < 1e-3) continue; take(Math.abs(d - l.r), 'touching'); take(d + l.r, 'touching'); take(d, 'through a middle') } }
  // Its own copies round the wheel, and the rim.
  for (const f of turns(t)) { const d = gap(f(c), c); if (d > 0.02) take(d / 2, 'touching its neighbours') }
  take(1 - Math.hypot(...c), 'touching the rim', 1.2); for (const q of s.nodes) take(gap(q, c), 'through a crossing', 0.8)
  return out
}
/** Where the bend of a curve is held. */
export function bendAt(s: Extract<Stroke, { kind: 'curve' }>): P2 { return partsOf(s)[0][1] }
/** The bend that brings the line under the hand. Straight, and half a circle, are easy to find. */
export function bendTo(s: Extract<Stroke, { kind: 'curve' }>, p: P2) {
  const b: P2 = s.flow ? [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2] : s.b, x = b[0] - s.a[0], y = b[1] - s.a[1], l = x * x + y * y, h = (2 * ((p[1] - (s.a[1] + b[1]) / 2) * x - (p[0] - (s.a[0] + b[0]) / 2) * y)) / l
  const v = Math.max(-2, Math.min(2, h)); return [0, 1, -1].find(k => Math.abs(v - k) < 0.06) ?? Math.round(v * 1000) / 1000
}
/** A circle the size of the nook between two of the ring and the rim is what most designs want next. */
export const usual = (t: Tracery) => { const last = t.strokes.findLast(s => s.kind === 'circle'); return last?.kind === 'circle' ? last.r : nook(t.n).r }
