import type { P2, Vec3 } from '../build/mesh'
import type { Finish, Part, Pieces } from '../build/pieces'
import { ribProfile } from '../build/shapes'
import type { BayDesign } from '../model/params'
import { mirrored, outline, type Profile } from './profile'

/** The picture of voussoirs has a bed joint at every 0.4 of its length, whatever the size of the stones it is laid on. */
export const ROW = 0.4
// A field is read, and not only the whole, so that the keeper of finished pieces sees when the choice is taken away.
export const isLaid = (d: BayDesign) => d.masonry?.crown !== undefined
/** The finish of a run of voussoirs, and of a single stone, where the masonry is set out. */
export const cutOf = (d: BayDesign): Finish => (isLaid(d) ? 'cut' : 'dressed')
export const wholeOf = (d: BayDesign): Finish => (isLaid(d) ? 'whole' : 'dressed')
/** Shafts stand as single stones set on end, or are built up in courses with the pier. A shaft in two stones is always built up. */
export const shaftOf = (d: BayDesign): Finish => { const tall = isLaid(d) && d.masonry!.shafts === 'monolith'; return d.masonry?.stoneShaft ? (tall && !d.masonry?.dress?.shaft?.with ? 'stem' : 'shaft') : tall && !d.masonry?.stoneCarving ? 'whole' : 'dressed' }
/** Capitals and bases, which may be cut from a finer stone than the work about them. */
export const carvedOf = (d: BayDesign, plain: Finish): Finish => (d.masonry?.stoneCarving ? 'carved' : plain)
/** Where the plain length of a lesser shaft goes, if the shafts have a stone of their own. */
export const stemOf = (p: Pieces, part: Part, d: BayDesign) => (d.masonry?.stoneShaft ? p.get(part, shaftOf(d)) : d.masonry?.stoneCarving ? p.get(part, 'dressed') : undefined)

/** Stones in one side of an arch. With a key the last of them is a half stone at the crown. */
export function countStones(length: number, size: number, crown: 'joint' | 'key') {
  const n = crown === 'key' ? Math.max(1, Math.round(length / size - 0.5)) + 0.5 : Math.max(1, Math.round(length / size))
  return { n, size: length / n }
}
/** Where a stone joint falls, for a point at `s` from the crown in a side `length` long: whole numbers are joints. */
export const jointAt = (s: number, length: number, n: number) => (s / length) * n + (n % 1)

export type Lay = (i: number, y: number) => number
/**
 * Sets out an arch along its path. Above the springers the joints point to the middle of the curve. The lowest courses,
 * the tas-de-charge, lie level, so that they bond into the wall and need no centring.
 */
export function voussoirs(d: BayDesign, path: Vec3[], o: { tas?: boolean; size?: number; /** Stones in a side, where it must match its neighbours. */ count?: number } = {}): Lay | undefined {
  const m = d.masonry; if (!m || !isLaid(d)) return undefined
  const along = [0]; for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(...path[i].map((v, k) => v - path[i - 1][k])))
  const top = path.reduce((a, p, i) => (p[1] > path[a][1] + 1e-9 ? i : a), 0), size = o.size ?? m.voussoir
  const side = (ends: number, step: number) => {
    const all = Math.abs(along[ends] - along[top]); if (all < 1e-6) return null
    const foot = path[ends][1], high = o.tas && m.tas > 0 ? Math.min(m.tas * m.course, (path[top][1] - foot) * 0.6) : 0
    let length = all, level = foot
    if (high > 0) for (let i = ends; i !== top; i += step) if (path[i + step][1] >= foot + high) { const t = (foot + high - path[i][1]) / (path[i + step][1] - path[i][1]); length = Math.abs(along[i] + (along[i + step] - along[i]) * t - along[top]); level = foot + high; break }
    const n = o.count ?? countStones(length, size, m.crown).n, rows = Math.max(1, Math.round((level - foot) / m.course)), course = (level - foot) / rows
    return { length, level, n, course }
  }
  const a = side(0, 1), b = side(path.length - 1, -1)
  return (i, y) => {
    const s = i < top ? a : b, r = Math.abs(along[i] - along[top]); if (!s) return 0
    return (r <= s.length + 1e-9 || !s.course ? jointAt(r, s.length, s.n) : Math.ceil(s.n) + Math.max(0, s.level - y) / s.course) * ROW
  }
}
/** The outline of a rib: the template the mason drew, or the shape the church already has. */
export function ribOf(d: BayDesign, w: number, depth: number): P2[] {
  const p = d.masonry?.rib
  // A band much wider than it is deep is an arch of its own, and a rib's template would leave it bare at the sides.
  return p && w <= depth * 0.9 ? cutTo(p, depth) : ribProfile(w, depth, d.ribShape)
}
export const cutTo = (p: Profile, depth: number): P2[] => { const all = outline(mirrored(p)).map(([x, y]) => [-x * depth, y * depth] as P2); return [[all[0][0], -0.05], ...all, [all[all.length - 1][0], -0.05]] }
/** The side of a moulding that hangs below its arch, whichever way the arch was drawn. */
export function hanging(path: Vec3[], side: Vec3): Vec3 {
  const top = path.reduce((a, p, i) => (p[1] > path[a][1] ? i : a), 0), a = path[Math.max(0, top - 1)], b = path[Math.min(path.length - 1, top + 1)]
  return (b[2] - a[2]) * side[0] > (b[0] - a[0]) * side[2] ? [-side[0], -side[1], -side[2]] : side
}
/** A rib under a vault. Its back lies along the path, against the web, and its mouldings hang below. */
export function sweepRib(p: Pieces, part: Part, d: BayDesign, path: Vec3[], side: Vec3, w: number, depth: number, tas = true) { p.get(part, cutOf(d)).sweep(path, hanging(path, side), ribOf(d, w, depth), false, voussoirs(d, path, { tas })) }

/** The string's template as the builder sweeps it: height first, then how far it stands out. */
export const stringOf = (p: Profile, tall: number): P2[] => outline(p).map(([x, y]) => [(y - 0.5) * tall, x * tall])
/** Lays long stones end to end. */
export const endToEnd = (d: BayDesign, path: Vec3[], size = 0.9): Lay | undefined => { if (!isLaid(d)) return undefined; let run = 0; const along = path.map((p, i) => (run += i ? Math.hypot(...p.map((v, k) => v - path[i - 1][k])) : 0)), n = Math.max(1, Math.round(run / size)); return i => (along[i] / run) * n * ROW }

/** The middle of each side of a pointed arch of this size, and how long its curve is. A low arch has one middle. */
export function curveOf(half: number, rise: number) {
  if (rise >= half) { const R = (half * half + rise * rise) / (2 * half), from = Math.atan2(rise, R - half); return { R, cx: half - R, cy: 0, from, turn: from } }
  const R = (half * half + rise * rise) / (2 * rise), low = Math.asin(half / R); return { R, cx: 0, cy: rise - R, from: Math.PI / 2, turn: low }
}
/** Where the stones of an arch change colour by turns, every ring of it is cut into as many stones as the outermost, or the colours would fall at random across it. */
export function inStep(d: BayDesign, half: number, rise: number): number | undefined {
  const m = d.masonry; if (!m || !isLaid(d) || !m.stoneArch || !m.dress?.arch?.with) return undefined
  const c = curveOf(half, rise); return countStones(c.R * c.turn, m.voussoir, m.crown).n
}
/** The picture's place for any point of a ring of voussoirs, drawn in (s, y) about its springing. */
export function ringUv(d: BayDesign, half: number, rise: number, y0: number, count?: number): ((s: number, y: number, z: number, edge: boolean) => P2) | undefined {
  const m = d.masonry; if (!m || !isLaid(d)) return undefined
  const c = curveOf(half, rise), length = c.R * c.turn, n = count ?? countStones(length, m.voussoir, m.crown).n
  return (s, y, z, edge) => { const x = Math.abs(s) - c.cx, h = y - y0 - c.cy, angle = Math.atan2(h, x); return [edge ? z : Math.hypot(x, h), jointAt(Math.max(0, c.from - angle) * c.R, length, n) * ROW] }
}

/** How a web is coursed: in the French way its courses run level with the ridge, in the English way they lean and meet there in a saw edge. */
export function webUv(way: 'french' | 'english', len: number, wide: number, girth: (x: number, share: number) => number): (x: number, share: number) => P2 {
  const whole = girth(len, 1), lean = way === 'french' ? 0 : (Math.PI / 2 - Math.atan2(wide, len)) / 2, c = Math.cos(lean), s = Math.sin(lean)
  return (x, share) => { const g = whole - girth(x, Math.abs(share)), b = len - x; return [b * c - g * s, b * s + g * c] }
}
