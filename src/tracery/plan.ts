import type { P2 } from '../build/mesh'
import type { TraceryPlan } from '../build/shapes'
import { readTracery } from './design'
import { solve, type Solved } from './solve'

const KEPT = new Map<string, Solved | null>()
/** The stone of a saved wheel, worked out once. */
export function solved(s: string): Solved | null {
  let r = KEPT.get(s); if (r !== undefined) return r
  const t = readTracery(s); r = t && solve(t); if (KEPT.size > 12) KEPT.delete(KEPT.keys().next().value!)
  KEPT.set(s, r); return r
}
/** A drawn wheel at its real size, in a round of radius R about a middle at height cy. Null where nothing was drawn. */
export function planDrawn(cy: number, R: number, s: string): TraceryPlan | null {
  const w = s ? solved(s) : null; if (!w) return null
  // The outer edge of the rim lies on the edge of the round.
  const k = R / (1 + w.half), to = ([x, y]: P2): P2 => [x * k, cy + y * k]
  const roses = w.cells.filter(c => c.holes.length && c.disc.r * k > 0.08).map(c => ({ x: c.disc.x * k, y: cy + c.disc.y * k, r: c.disc.r * k, far: Math.hypot(c.disc.x, c.disc.y), a: (Math.atan2(c.disc.x, c.disc.y) + Math.PI * 2 + 0.01) % (Math.PI * 2) }))
  // Pictures are hung in this order: the middle, then the largest lights first, clockwise from the top.
  const rank = (r: (typeof roses)[number]) => (r.far < 0.03 ? Infinity : Math.round(r.r * 50))
  roses.sort((a, b) => rank(b) - rank(a) || a.a - b.a)
  return { half: R, sill: cy - R, spring: cy, rise: R, holes: w.cells.flatMap(c => c.holes.map(h => h.map(to))), rims: w.bars.map(b => ({ path: b.path.map(to), closed: b.closed, ...(b.light ? { light: true } : {}) })), lancets: [], petals: [], roses: roses.map(({ x, y, r, far }) => (far < 0.03 ? { x: 0, y: cy, r } : { x, y, r })) }
}
