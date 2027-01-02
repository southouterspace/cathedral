import { opensAt } from '../chapels/beside'
import type { Ground, Shape } from '../build/pack'
import { within } from '../dome/dome'
import type { Site } from '../land/site'
import { swell } from '../wave/wave'

const EYE = 1.68
/** How far a waved wall moves the edge of the aisle here. The shader's own copy of this is in materials.ts. */
function edge(s: Shape, along: number, y: number, arm: 'nave' | 'choir' | 'transept') {
  const w = s.wave; if (!w) return 0
  const bays = s.scope !== 'bay' ? s.waved[arm] : arm === 'transept' ? 0 : s.places.centre.length, from = s.scope === 'bay' ? -w.bay * 0.5 * s.places.centre.length : s.plan.corner, t = along - from
  return t < 0 || t > bays * w.bay ? 0 : swell(w, y, t - (Math.floor(t / w.bay) + 0.5) * w.bay)
}
/** True where a roof or a vault covers the point. The shader's own test in materials.ts must say the same. */
export function indoors(s: Shape, x: number, y: number, z: number) {
  const g = s.dims, l = s.plan, high = g.a + g.tw * 0.35, low = g.outer + 0.2, ax = Math.abs(x), az = Math.abs(z), church = s.scope !== 'bay'
  const west = church ? l.west + 0.9 : s.box.max[2] - 0.8, east = church ? l.east : west, south = church ? l.south + 0.9 : 0, along = z < west && z > -east, across = ax < south
  if (church && l.dome && within(l.dome, x, y, z)) return true
  if (y < g.H + 0.5 && ((ax < high && along) || (az < high && across))) return true
  if (y > g.arcadeTop + 0.35) return church && z <= -l.east && Math.hypot(x, z + l.east) < high && y < g.H + 0.5
  if ((ax < low + edge(s, church ? az : z, y, z > 0 ? 'nave' : 'choir') && along) || (az < low + edge(s, ax, y, 'transept') && across)) return true
  if (church && l.beside && ax < l.beside.x1 + 0.2 && opensAt(l, z)) return true
  if (church && l.lady.n && z <= -l.east - l.ring && Math.hypot(ax, Math.max(0, -z - l.far + l.chapelR + 0.9)) < l.chapelR + 0.35) return true
  return church && z <= -l.east && Math.hypot(x, z + l.east) < (l.chapels ? l.round - l.east - 1 : l.ring)
}
/** How high the floor is, for the altar steps and the stalls. */
export const floorAt = (s: Shape, x: number, z: number) => s.site?.outside(x, z) ? s.site.height(x, z) : s.fitted.steps.reduce((h, p) => (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && (!p.r || Math.hypot(x, z + s.plan.east) < p.r) ? Math.max(h, p.y) : h), 0)

/** A walker as wide as a pair of shoulders, who slides along whatever cannot be walked through. */
export function step(g: Ground, from: { x: number; z: number }, dx: number, dz: number, r = 0.3, escape = true, site?: Site) {
  const free = (x: number, z: number) => {
    const c0 = Math.floor((x - r - g.x) / g.cell), c1 = Math.floor((x + r - g.x) / g.cell), r0 = Math.floor((z - r - g.z) / g.cell), r1 = Math.floor((z + r - g.z) / g.cell)
    if (c0 < 0 || r0 < 0 || c1 >= g.w || r1 >= g.h) return !!g.open
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) if (g.solid[j * g.w + i]) { const ex = Math.max(Math.abs(g.x + (i + 0.5) * g.cell - x) - g.cell / 2, 0), ez = Math.max(Math.abs(g.z + (j + 0.5) * g.cell - z) - g.cell / 2, 0); if (ex * ex + ez * ez < r * r) return false }
    return true
  }
  const go = (x1: number, z1: number) => free(x1, z1) && (!site || site.passable(x, z, x1, z1))
  let { x, z } = from; const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.07))
  // Someone who begins inside a stone, because the building changed about them, may always walk out.
  if (!free(x, z)) return escape ? { x: x + dx, z: z + dz } : { x, z }
  for (let i = 0; i < n; i++) {
    const sx = dx / n, sz = dz / n
    if (go(x + sx, z + sz)) { x += sx; z += sz } else if (go(x + sx, z)) x += sx; else if (go(x, z + sz)) z += sz
    else {
      // Round a pier: try a little to either side.
      const a = Math.atan2(sz, sx), l = Math.hypot(sx, sz); let went = false
      for (const t of [0.6, -0.6, 1.1, -1.1]) if (!went && go(x + Math.cos(a + t) * l, z + Math.sin(a + t) * l)) { x += Math.cos(a + t) * l * 0.7; z += Math.sin(a + t) * l * 0.7; went = true }
      if (!went) break
    }
  }
  return { x, z }
}
export { EYE }
