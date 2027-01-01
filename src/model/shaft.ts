import { m, type BayDesign } from './params'

/**
 * The core of a pier from foot to top: how wide it is, and how deep its flutes are cut. The stone that is carved and the
 * stone that is weighed are both read from here. `t` runs from 0 at the foot to 1 under the capital.
 */
export interface Core {
  /** Half the width at the foot and at the top, metres. */
  foot: number; top: number
  /** Flutes at the foot and at the top. 0 is plain. */
  low: number; high: number
  /** Depth of a flute against half its width. */
  deep: number
}
type Shaped = Pick<BayDesign, 'pierDiameter' | 'pierTop' | 'flutesFoot' | 'flutesTop' | 'fluteDepth'>
const whole = (v: number) => Math.max(0, Math.round(v))
export function coreIn(d: Shaped): Core {
  const foot = m(d.pierDiameter) / 2
  return { foot, top: d.pierTop === 100 ? foot : foot * Math.min(2, Math.max(0.3, d.pierTop / 100)), low: whole(d.flutesFoot), high: whole(d.flutesTop), deep: Math.min(1, Math.max(0, d.fluteDepth)) }
}
export const isPlain = (c: Core) => c.foot === c.top && !isFluted(c)
export const isFluted = (c: Core) => (c.low > 0 || c.high > 0) && c.deep > 0
export const radiusAt = (c: Core, t: number) => c.foot + (c.top - c.foot) * t

const ease = (a: number, b: number, t: number) => { const s = Math.min(1, Math.max(0, (t - a) / (b - a))); return s * s * (3 - 2 * s) }
/** How much is left of the flutes that start at the foot, and how much has come of those that end at the top. They cross near the middle. */
export const sharesAt = (c: Core, t: number): [number, number] => (c.low === c.high ? [1, 0] : [c.low ? 1 - ease(0.3, 0.8, t) : 0, c.high ? ease(0.2, 0.7, t) : 0])
/** The greatest depth of `n` flutes round a core of radius R. A few wide ones may not eat the core away. */
const depthOf = (c: Core, n: number, R: number) => (n ? Math.min((c.deep * Math.PI * R) / n, R * 0.2) : 0)
/** A shallow hollow in each flute, with a sharp edge where two meet. An edge lies at angle 0, where the first shaft stands. */
const hollow = (n: number, a: number) => { const u = (a * n) / (Math.PI * 2), s = 2 * (u - Math.floor(u)) - 1; return 1 - s * s }
/** Two cuts in one place: about as deep as the deeper, and rounded where they cross. */
const both = (u: number, v: number) => (!v ? u : !u ? v : (u ** 4 + v ** 4) ** 0.25)
/** How deep the chisel has gone at angle `a`. `ends` lets each set run out near the base and the capital. */
export function cutAt(c: Core, t: number, a: number, ends: [number, number] = [1, 1]) {
  const R = radiusAt(c, t), [p, q] = sharesAt(c, t)
  return both(p && p * ends[0] * depthOf(c, c.low, R) * hollow(c.low, a), q && q * ends[1] * depthOf(c, c.high, R) * hollow(c.high, a))
}
/** The stone in a level cut, m². */
export function areaAt(c: Core, t: number) {
  const R = radiusAt(c, t); if (!isFluted(c)) return (Math.PI / 4) * (2 * R) * (2 * R)
  let sum = 0; const n = 360
  for (let i = 0; i < n; i++) sum += (R - cutAt(c, t, ((i + 0.5) / n) * Math.PI * 2)) ** 2
  return (Math.PI * sum) / n
}
/** The mean of it over the whole height. */
export const meanArea = (c: Core) => { const at = areaAt(c, 0); return isPlain(c) ? at : (at + 4 * areaAt(c, 0.25) + 2 * areaAt(c, 0.5) + 4 * areaAt(c, 0.75) + areaAt(c, 1)) / 12 }
/** The width of the round that fits inside the flutes, where a hidden core or its tendons may stand. */
export function clearAt(c: Core, t: number) { const R = radiusAt(c, t), [p, q] = sharesAt(c, t); return 2 * (R - both(p * depthOf(c, c.low, R), q * depthOf(c, c.high, R))) }

/** The angles to carve at: a strip for each stretch between two edges, so that every edge stays sharp. */
export function strips(c: Core): number[][] {
  const turn = Math.PI * 2, most = Math.max(c.low, c.high), edges = [...new Set([c.low, c.high].flatMap(n => Array.from({ length: n }, (_, i) => Math.round((i / n) * 1e9) / 1e9)))].sort((a, b) => a - b)
  return edges.map((e, i) => { const to = edges[i + 1] ?? 1, n = Math.max(2, Math.ceil((to - e) * most * (c.low && c.high && c.low !== c.high ? 8 : 6)), Math.ceil((to - e) * 40)); return Array.from({ length: n + 1 }, (_, k) => (e + ((to - e) * k) / n) * turn) })
}
/** Heights to carve at, as shares of `tall`, each with how far either set has opened there. A flute ends in a rounded head as long as half its width. */
export function courses(c: Core, tall: number): { t: number; ends: [number, number] }[] {
  const reach = (n: number, R: number) => (n ? Math.min(0.2, (Math.PI * R) / n / tall) : 0.02), a = reach(c.low || c.high, c.foot), b = reach(c.high || c.low, c.top), ts = new Set<number>()
  for (let i = 0; i <= 5; i++) { const s = 1 - Math.cos((i / 5) * (Math.PI / 2)); ts.add(a * s); ts.add(1 - b * s) }
  if (c.low !== c.high) for (let i = 0; i <= 30; i++) ts.add(0.2 + 0.02 * i)
  const head = (s: number) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, s)) ** 2))
  return [...ts].sort((x, y) => x - y).map(t => { const e = head(t / a) * head((1 - t) / b); return { t, ends: [e, e] } })
}
