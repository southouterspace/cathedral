import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'

/** The singers' stalls: two rows on each side of the choir, or null where they do not stand. `back` is the face of the upper row from the middle of the church. */
export function stallsOf(d: BayDesign, l: Plan) {
  const g = l.g, from = l.corner + 0.6, to = l.corner + Math.max(0, l.choir - 1) * g.L - 0.4, seat = 0.72
  if (d.stalls !== 'yes' || l.choir <= 1 || to - from <= 3) return null
  const count = Math.floor((to - from) / seat); return { from, to, seat, count, back: g.a - g.D * 0.72 - 0.35, places: count * 4 }
}
