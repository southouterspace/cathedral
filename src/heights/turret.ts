import type { MeshBuilder, P2 } from '../build/mesh'
import { hollow, type Block } from './cut'
import { chord, HALF, type Turret } from './plan'
import { buildSteps, buildReveal, buildTurret, buildWell, HEAD, slitBearing, slitsFor, SLIT, type Gap, type Slit } from './vice'

/** What a turret is laid with: rough inner walls, the steps, and the outer face with its mouldings. */
export interface Hands { inside: MeshBuilder; steps: MeshBuilder; face: MeshBuilder; trim: MeshBuilder }

/** A hollow turret with its stair and its passages. `faces` are the ways in which light can reach it, from the height `open` up. */
export function buildStair(b: Hands, t: Turret, faces: number[], open: number, rings: number[], doors: Gap[] = []) {
  const { vice: v, r, R } = t, end = v.doors[v.doors.length - 1].y + HEAD + 0.25
  const slits: Slit[] = slitsFor(v, faces, 0, end - 0.4).filter(s => s.y > open || s.a === faces[0]).map(s => ({ ...s, a: slitBearing(v, s.a) }))
  // Where a passage leaves the turret, neither its outer face nor its mouldings may cross the way.
  const across = t.rooms.flatMap((q): Gap[] => [0, 1, 2, 3].flatMap(i => {
    const to = (i * Math.PI) / 2, nx = Math.round(Math.cos(to)), nz = Math.round(Math.sin(to)), x = v.x + nx * R, z = v.z + nz * R, eps = 0.01
    const lo = nx ? q.z0 - v.z : q.x0 - v.x, hi = nx ? q.z1 - v.z : q.x1 - v.x, near = nx ? q.x0 < x - eps && q.x1 > x + eps : q.z0 < z - eps && q.z1 > z + eps, s = nx ? nx : -nz
    return near && lo < 0.3 && hi > -0.3 ? [{ to, off: (s * (lo + hi)) / 2, half: (hi - lo) / 2, y0: q.y0, y1: q.y1 }] : []
  }))
  // A slit is cut in whichever flat face it comes out by.
  const gaps: Gap[] = slits.map(s => { const n = Math.round(s.a / (Math.PI / 4)) * (Math.PI / 4), off = s.a - n; return { to: n, off: R * Math.tan(off), half: SLIT, y0: s.y, y1: s.y + s.h } })
  buildWell(b.inside, v, v.knots[0].y, end, R / Math.cos(Math.PI / 24), slits)
  buildSteps(b.steps, v)
  const C = chord(r), mouth: Block = { x0: v.x - C, x1: v.x + C, y0: -1e3, y1: 1e3, z0: v.z - C, z1: v.z + C }
  // Each level is hollowed by itself, since a room at one height must not open the wall of another.
  for (const y of new Set(t.rooms.map(q => q.y0))) hollow(b.inside, t.rooms.filter(q => q.y0 === y), [mouth, ...t.opens.filter(q => q.y0 <= y + 1e-6 && q.y1 > y)], b.steps)
  for (const o of v.doors) if (o.id === 'top') buildReveal(b.inside, b.steps, v, o, R, HALF)
  buildTurret(b.face, v.x, v.z, R, 0, t.top, [...gaps, ...doors, ...across])
  const Q = R / Math.cos(Math.PI / 8), at = (list: P2[]) => ring(b.trim, v.x, v.z, list, [...doors, ...across], t.rooms)
  at([[Q * 1.12, 0], [Q * 1.12, 1], [Q, 1.35]])
  for (const y of rings) at([[Q, y - 0.12], [Q + 0.14, y], [Q + 0.14, y + 0.12], [Q, y + 0.24]])
  at([[Q, t.top - 0.35], [Q * 1.15, t.top - 0.1], [Q * 1.15, t.top + 0.25], [Q * 0.9, t.top + 0.35], [0, t.top + 0.35]])
}
/** Turned eight-sided, with its flat faces square to the wall. */
function ring(b: MeshBuilder, x: number, z: number, list: P2[], gaps: Gap[], rooms: Block[]) {
  const n = 8
  for (let i = 0; i + 1 < list.length; i++) {
    const [r0, y0] = list[i], [r1, y1] = list[i + 1]
    for (let k = 0; k < n; k++) {
      const to = ((k + 1) / n) * Math.PI * 2; if (gaps.some(g => Math.cos(g.to - to) > 0.99 && g.y0 < y1 && g.y1 > y0)) continue
      const m = Math.max(r0, r1), inside = (q: number) => rooms.some(o => { const x1 = x + Math.cos(q) * m, z1 = z + Math.sin(q) * m; return x1 > o.x0 && x1 < o.x1 && z1 > o.z0 && z1 < o.z1 && o.y0 < y1 && o.y1 > y0 })
      // A slanting face may also stand in a passage that goes by the turret.
      if ([0.3, 0.5, 0.7].some(e => inside(to + ((e - 0.5) * Math.PI * 2) / n))) continue
      const a = ((k + 0.5) / n) * Math.PI * 2, c = a + (Math.PI * 2) / n, P = (r: number, y: number, q: number) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r] as [number, number, number]
      if (r1 < 1e-6) b.quad(P(r0, y0, c), P(r0, y0, a), P(0, y1, a), P(0, y1, a)); else b.quad(P(r0, y0, c), P(r0, y0, a), P(r1, y1, a), P(r1, y1, c))
    }
  }
}
