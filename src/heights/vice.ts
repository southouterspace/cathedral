import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { face } from './cut'

/** A door off a spiral stair: the height of its sill, and the way one faces when leaving by it, as an angle from +x towards +z. */
export interface Door { y: number; to: number; id: string }
/** A door before the stair is planned: it may open any one of several ways, whichever gives the fairest steps. */
export interface Wish { y: number; to: number[]; id: string }
/** A straight or level stretch of the stair, by the angle turned since the foot. */
export interface Knot { u: number; y: number }
/**
 * A spiral stair about (x, z). `r` is the radius of its well, `newel` that of the post. Doors are listed from the foot up,
 * and the foot may lie below the floor of the church.
 */
export interface Vice { id: string; x: number; z: number; r: number; newel: number; sense: 1 | -1; doors: Door[]; knots: Knot[]; steps: number; riser: [number, number] }

const TAU = Math.PI * 2
/** Half the angle that a door takes from the wall. Its opening is then as wide as the well's own radius. */
export const HALF_DOOR = Math.PI / 6
export const HEAD = 2.05
/** A full turn must rise at least this much, or a climber would strike the steps above. */
const CLEAR = 2.05

/** How far a flight is from sixteen steps to the turn. */
const strain = (f: { n: number; sweep: number }) => Math.abs((f.sweep - 2 * HALF_DOOR) / f.n - Math.PI / 8)
/** Steps between two doors: how many, and through what angle. Null where no turn both fits the doors and leaves headroom. */
export function flight(rise: number, turnTo: number, aim: number): { n: number; sweep: number } | null {
  const fair = Math.max(1, Math.round(rise / aim))
  // A step more or less can make a turn fit that otherwise would not.
  for (const by of [0, 1, -1, 2, -2]) { const n = fair + by; if (n < 1 || (by && (rise / n > 0.25 || rise / n < 0.15))) continue; const f = turnIn(rise, turnTo, n); if (f) return f }
  return null
}
function turnIn(rise: number, turnTo: number, n: number): { n: number; sweep: number } | null {
  const level = 2 * HALF_DOOR, base = ((turnTo % TAU) + TAU) % TAU
  let best: { n: number; sweep: number } | null = null, least = Infinity
  for (let k = 0; k < 80; k++) {
    const sweep = base + k * TAU, each = (sweep - level) / n
    if (each < 0.2 || each > 0.62) continue
    // Only a stair that passes over itself can be too low.
    if (sweep > TAU - 0.01 && (rise / (sweep - level)) * (TAU - level) < CLEAR) continue
    const off = Math.abs(each - Math.PI / 8); if (off < least) { least = off; best = { n, sweep } }
  }
  return best
}

/** Plans a stair through its doors. A door that no fair flight can reach is left out. */
export function planVice(o: { id: string; x: number; z: number; r: number; newel?: number; sense: 1 | -1; doors: Wish[]; aim: number }): Vice {
  const [foot, ...rest] = [...o.doors].sort((a, b) => a.y - b.y), first: Door = { ...foot, to: foot.to[0] }, doors = [first], knots: Knot[] = [{ u: -HALF_DOOR, y: first.y }, { u: HALF_DOOR, y: first.y }]
  let u = 0, steps = 0, low = Infinity, high = 0
  for (const d of rest) {
    const from = doors[doors.length - 1], ways = d.to.flatMap(to => { const f = flight(d.y - from.y, (to - from.to) * o.sense, o.aim); return f ? [{ ...f, to }] : [] })
    const f = ways.sort((a, b) => strain(a) - strain(b))[0]; if (!f) continue
    u += f.sweep; steps += f.n; low = Math.min(low, (d.y - from.y) / f.n); high = Math.max(high, (d.y - from.y) / f.n)
    knots.push({ u: u - HALF_DOOR, y: d.y }, { u: u + HALF_DOOR, y: d.y }); doors.push({ y: d.y, id: d.id, to: f.to })
  }
  return { id: o.id, x: o.x, z: o.z, r: o.r, newel: o.newel ?? 0.1, sense: o.sense, doors, knots, steps, riser: [steps ? low : o.aim, steps ? high : o.aim] }
}

/** The height of the stair where `u` has been turned since the foot. */
export function heightAt(v: Vice, u: number) {
  const k = v.knots; if (u <= k[0].u) return k[0].y
  for (let i = 1; i < k.length; i++) if (u <= k[i].u) { const a = k[i - 1], b = k[i]; return a.y + ((b.y - a.y) * (u - a.u)) / (b.u - a.u || 1) }
  return k[k.length - 1].y
}
/** The angle turned when the stair stands at one of its doors. */
export const turnAt = (v: Vice, door: number) => v.knots[door * 2].u + HALF_DOOR
/** The direction from the newel, from +x towards +z, after turning `u`. */
export const bearing = (v: Vice, u: number) => v.doors[0].to + v.sense * u

const SEG = 24, STEP = TAU / SEG
const at = (v: Pick<Vice, 'x' | 'z'>, r: number, a: number, y: number): Vec3 => [v.x + Math.cos(a) * r, y, v.z + Math.sin(a) * r]

/** A slit for light, on one of the eight faces of the turret. */
export interface Slit { a: number; y: number; h: number }
/** Slits up the open faces of a turret, one to about each turn of the stair, clear of the doors. */
export function slitsFor(v: Vice, faces: number[], from: number, to: number): Slit[] {
  const out: Slit[] = []; if (!faces.length) return out
  for (let y = from + 1.2, i = 0; y < to - 1.4; y += 2.9, i++) if (v.doors.every(d => y > d.y + HEAD + 0.3 || y + 1 < d.y - 0.3)) out.push({ a: faces[i % faces.length], y, h: 0.85 })
  return out
}

/** The steps, each cut in one piece with its drum of the newel, from the foot to the last door. */
export function buildSteps(b: MeshBuilder, v: Vice, coarse = false) {
  const top = v.knots[v.knots.length - 1].y
  b.lathe([[v.newel, v.knots[0].y], [v.newel, top + HEAD]], v.x, v.z, 12)
  if (coarse) return
  let done = 0
  for (let i = 1; i < v.knots.length; i++) {
    const a = v.knots[i - 1], c = v.knots[i], level = c.y - a.y < 1e-6
    const n = level ? 1 : Math.max(1, Math.round((c.y - a.y) / ((v.riser[0] + v.riser[1]) / 2))), h = (c.y - a.y) / n, w = (c.u - a.u) / n
    for (let s = 0; s < n; s++) tread(b, v, a.u + w * s, a.u + w * (s + 1), level ? a.y : a.y + h * (s + 1), level ? 0.2 : h + 0.06)
    if (!level) done += n
  }
  return done
}
/** One step: a wedge with a flat top, a riser in front and a sloped underside. */
function tread(b: MeshBuilder, v: Vice, u0: number, u1: number, y: number, thick: number) {
  const cuts = Math.max(1, Math.ceil((u1 - u0) / 0.28)), R = v.r + 0.05, r = v.newel * 0.8, A = (i: number) => bearing(v, u0 + ((u1 - u0) * i) / cuts)
  for (let i = 0; i < cuts; i++) {
    const p = A(i), q = A(i + 1)
    face(b, [at(v, r, p, y), at(v, R, p, y), at(v, R, q, y), at(v, r, q, y)], [0, 1, 0])
    face(b, [at(v, r, p, y - thick), at(v, R, p, y - thick), at(v, R, q, y - thick), at(v, r, q, y - thick)], [0, -1, 0])
  }
  for (const [k, back] of [[0, 1], [cuts, -1]] as const) {
    const a = A(k), t = v.sense * back
    face(b, [at(v, r, a, y - thick), at(v, R, a, y - thick), at(v, R, a, y), at(v, r, a, y)], [Math.sin(a) * t, 0, -Math.cos(a) * t])
  }
}

/**
 * The round wall of the well, seen from within, open where its doors and slits are. `outer` is the distance from the newel to
 * the flat faces of the turret, for the splay of each slit.
 */
export function buildWell(b: MeshBuilder, v: Vice, y0: number, y1: number, outer: number, slits: Slit[]) {
  const holes = [...v.doors.flatMap(d => [-2, -1, 0, 1].map(k => ({ s: seat(v, d.to + (k + 0.5) * STEP), y0: d.y, y1: d.y + HEAD }))), ...slits.map(l => ({ s: seat(v, l.a), y0: l.y, y1: l.y + l.h }))]
  const start = v.doors[0].to
  for (let s = 0; s < SEG; s++) {
    const a = start + s * STEP, c = a + STEP, mid = a + STEP / 2, n: Vec3 = [-Math.cos(mid), 0, -Math.sin(mid)]
    const mine = holes.filter(h => h.s === s).sort((p, q) => p.y0 - q.y0)
    let y = y0
    for (const h of [...mine, { y0: y1, y1: y1 }]) { if (h.y0 > y + 1e-4) face(b, [at(v, v.r, a, y), at(v, v.r, c, y), at(v, v.r, c, h.y0), at(v, v.r, a, h.y0)], n); y = Math.max(y, h.y1) }
    face(b, [at(v, 0, a, y1), at(v, v.r, a, y1), at(v, v.r, c, y1), at(v, 0, c, y1)], [0, -1, 0])
  }
  for (const l of slits) {
    // The splay opens inwards from a slit that a hand can cover.
    const s = seat(v, l.a), a = start + s * STEP, c = a + STEP, mid = a + STEP / 2, side: Vec3 = [-Math.sin(mid), 0, Math.cos(mid)], o = (k: number, y: number): Vec3 => [v.x + Math.cos(mid) * outer + side[0] * k * SLIT, y, v.z + Math.sin(mid) * outer + side[2] * k * SLIT]
    const yy = l.y + l.h
    face(b, [at(v, v.r, a, l.y), o(-1, l.y), o(-1, yy), at(v, v.r, a, yy)], side); face(b, [at(v, v.r, c, l.y), o(1, l.y), o(1, yy), at(v, v.r, c, yy)], [-side[0], 0, -side[2]])
    face(b, [at(v, v.r, a, l.y), at(v, v.r, c, l.y), o(1, l.y), o(-1, l.y)], [0, 1, 0]); face(b, [at(v, v.r, a, yy), at(v, v.r, c, yy), o(1, yy), o(-1, yy)], [0, -1, 0])
  }
}
/** Half the width of a slit on the outside. */
export const SLIT = 0.07
/** The twenty-fourth of the wall that holds a bearing. */
const seat = (v: Vice, a: number) => ((Math.floor((a - v.doors[0].to) / STEP + 1e-6) % SEG) + SEG) % SEG
/** The middle of the twenty-fourth that lies nearest to a bearing, where a slit can be cut. */
export const slitBearing = (v: Vice, a: number) => v.doors[0].to + (seat(v, a) + 0.5) * STEP

/** Corners of an eight-sided turret whose flat faces stand `R` from the middle and look along the axes and between them. */
export const octagon = (x: number, z: number, R: number): P2[] => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU, q = R / Math.cos(Math.PI / 8); return [x + Math.cos(a) * q, z + Math.sin(a) * q] as P2 })

/** An opening in one outer face of a turret: which way the face looks, where it stands across the face, and how wide it is. */
export interface Gap { to: number; off: number; half: number; y0: number; y1: number }
/** The eight outer faces of a turret, with gaps for slits and doors. */
export function buildTurret(b: MeshBuilder, x: number, z: number, R: number, y0: number, y1: number, gaps: Gap[]) {
  const half = R * Math.tan(Math.PI / 8)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, n: Vec3 = [Math.cos(a), 0, Math.sin(a)], t: Vec3 = [-n[2], 0, n[0]], P = (s: number, y: number): Vec3 => [x + n[0] * R + t[0] * s, y, z + n[2] * R + t[2] * s]
    const mine = gaps.filter(g => Math.abs(Math.atan2(Math.sin(g.to - a), Math.cos(g.to - a))) < 0.01), cuts = (lo: number, hi: number, l: number[]) => [...new Set([lo, hi, ...l.filter(v => v > lo + 1e-4 && v < hi - 1e-4)])].sort((p, q) => p - q)
    const S = cuts(-half, half, mine.flatMap(g => [g.off - g.half, g.off + g.half]))
    // Each upright band between the edges of the gaps is closed from gap to gap.
    for (let k = 0; k + 1 < S.length; k++) {
      const s = (S[k] + S[k + 1]) / 2, here = mine.filter(g => Math.abs(s - g.off) < g.half).sort((p, q) => p.y0 - q.y0); let y = y0
      for (const g of [...here, { y0: y1, y1 }]) { if (g.y0 > y + 1e-4) face(b, [P(S[k], y), P(S[k + 1], y), P(S[k + 1], g.y0), P(S[k], g.y0)], n); y = Math.max(y, g.y1) }
    }
  }
}

/** A straight flight of stone steps, from the foot of its first riser at `from` to its head. The foot may lie below the floor. */
export function buildFlight(b: MeshBuilder, f: { from: Vec3; to: Vec3; width: number; aim: number }) {
  const [x0, y0, z0] = f.from, [x1, y1, z1] = f.to, n = Math.max(1, Math.round(Math.abs(y1 - y0) / f.aim)), long = Math.hypot(x1 - x0, z1 - z0) || 1, up = y1 >= y0 ? 1 : -1
  const d: Vec3 = [(x1 - x0) / long, 0, (z1 - z0) / long], s: Vec3 = [-d[2], 0, d[0]], h = f.width / 2, P = (t: number, k: number, y: number): Vec3 => [x0 + d[0] * t + s[0] * k * h, y, z0 + d[2] * t + s[2] * k * h]
  for (let i = 0; i < n; i++) {
    const a = (long * i) / n, c = (long * (i + 1)) / n, y = y0 + ((y1 - y0) * (up > 0 ? i + 1 : i)) / n, below = y0 + ((y1 - y0) * (up > 0 ? i : i + 1)) / n, edge = up > 0 ? a : c
    face(b, [P(a, -1, y), P(c, -1, y), P(c, 1, y), P(a, 1, y)], [0, 1, 0])
    face(b, [P(edge, -1, below), P(edge, 1, below), P(edge, 1, y), P(edge, -1, y)], [-d[0] * up, 0, -d[2] * up])
  }
  return { steps: n, riser: Math.abs(y1 - y0) / n }
}

/** The thickness of the turret's wall at a door that opens straight to the outside. */
export function buildReveal(b: MeshBuilder, steps: MeshBuilder, v: Vice, door: Door, R: number, half: number) {
  const c = Math.cos(door.to), s = Math.sin(door.to), P = (d: number, k: number, y: number): Vec3 => [v.x + c * d - s * k * half, y, v.z + s * d + c * k * half], a = v.r * Math.cos(HALF_DOOR) - 0.02, y = door.y, t = y + HEAD
  face(steps, [P(a, -1, y), P(R, -1, y), P(R, 1, y), P(a, 1, y)], [0, 1, 0]); face(b, [P(a, -1, t), P(R, -1, t), P(R, 1, t), P(a, 1, t)], [0, -1, 0])
  for (const k of [1, -1]) face(b, [P(a, k, y), P(R, k, y), P(R, k, t), P(a, k, t)], [s * k, 0, -c * k])
}
