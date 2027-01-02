import { archY, derive, m, type BayDesign, type Dims } from '../model/params'
import type { P2 } from '../build/mesh'
import { planRose, planTracery, type TraceryPlan } from '../build/shapes'

/**
 * A dome over the crossing. Four triangles of a hollow sphere bring the square of the great arches to a ring. On the ring
 * stands a dark storey as tall as the roofs of the arms, then a drum with windows, then one shell or two, and a lantern.
 * Everything that builds, weighs or lights it asks here for its measures, in metres.
 */
export interface Dome {
  /** Sides of its plan; 0 is round. */
  sides: number
  /** Parts round the drum that are alike, and the windows in each. */
  faces: number; per: number
  /** Inner half width, the wall of the drum, and half the square of stone beneath it. */
  R: number; wall: number; S: number
  /** Levels: the ring over the great arches, the head of the dark storey, and where the shell springs. */
  ring: number; shelf: number; spring: number
  rise: number; shell: number
  /** From the inner face of the shell to the middle of its stone, behind whatever is sunk in it. */
  deep: number
  /** Half width of the opening at the top, and where the inner shell ends. */
  eye: number; crown: number
  /** The outer surface from its foot to its top: half width and height. */
  outer: P2[]
  two: boolean
  /** Half width, foot and height of the lantern, if there is one. */
  lantern: { r: number; y: number; h: number } | null
  top: number
  window: TraceryPlan | null
  /** Lights of the lantern. */
  slit: TraceryPlan | null
}

export const SIDES = { round: 0, eight: 8, twelve: 12, sixteen: 16 } as const
/** The flèche stands on the roof of the crossing, and gives way to a dome. Its height in pieds. */
export const flecheOf = (d: Pick<BayDesign, 'dome' | 'flecheHeight'>) => (d.dome === 'yes' ? 0 : d.flecheHeight)
/** What is left between one shell and the other at their foot. */
const GAP = 0.35
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** How much further the wall of a plan with sides stands at an angle than in the middle of a side. */
export function reach(sides: number, a: number) {
  if (!sides) return 1
  const step = (Math.PI * 2) / sides, off = a - Math.round(a / step) * step
  return 1 / Math.cos(off)
}

/** A bulb: it swells from its foot, draws in, and runs up to a point. Half widths against the half width of the foot, by height. */
const BULB: P2[] = [[0, 0], [0.12, 0.72], [0.27, 1], [0.44, 0.66], [0.62, -0.05], [0.78, 0], [0.9, 0], [1, 0]], NECK = [1, 1, 1, 1, 0.74, 0.33, 0.12, 0]
function bulb(t: number, swell: number) {
  const at = (i: number) => NECK[clamp(i, 0, NECK.length - 1)] + swell * BULB[clamp(i, 0, BULB.length - 1)][1]
  let i = 0; while (i < BULB.length - 2 && t > BULB[i + 1][0]) i++
  const u = (t - BULB[i][0]) / (BULB[i + 1][0] - BULB[i][0]), a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2)
  return Math.max(0, 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3))
}
/** The line of the outer shell. Without a swell it is an arch turned about the middle; a swell of a quarter makes it a whole bulb. */
function outline(half: number, rise: number, y0: number, swell: number, stop: number): P2[] {
  const n = 40, k = Math.min(1, swell / 0.12), out: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = Math.sin((i / n) * (Math.PI / 2)), y = k ? i / n : t
    // The half width of the arch at this height, found by halving.
    let a = 0, b = half; for (let q = 0; q < 30; q++) { const c = (a + b) / 2; if (archY(half, rise, c) > y * rise) a = c; else b = c }
    const r = i === n ? 0 : a * (1 - k) + half * bulb(y, swell) * k
    if (out.length && i > n / 2 && r <= stop) { const [r0, h0] = out[out.length - 1], f = (r0 - stop) / Math.max(1e-6, r0 - r); out.push([stop, h0 + (y0 + y * rise - h0) * f]); return out }
    out.push([r, y0 + y * rise])
  }
  return out
}

const known = new WeakMap<BayDesign, Dome | null>()
export function domeOf(d: BayDesign, g: Dims = derive(d)): Dome | null {
  if (d.dome !== 'yes') return null
  const had = known.get(d); if (had) return had
  const sides = SIDES[d.domePlan], count = Math.round(d.domeWindows), faces = sides || (count >= 4 ? count : 16), per = sides ? Math.max(1, Math.round(count / sides)) : 1
  const R = g.va, S = g.a + g.tw / 2, wall = clamp(m(d.domeWall), 0.4, S - R), ring = g.H + 0.25, shelf = g.wallTop + 0.15 + g.roofRise + 0.35, drum = Math.max(0.5, m(d.domeDrum)), spring = shelf + drum
  const rise = R * d.domeRise, shell = clamp(m(d.domeShell), 0.12, wall), eye = Math.min(m(d.domeEye) / 2, R * 0.5), two = d.domeShells === 'two'
  const crown = spring + archY(R, rise, eye), cut = d.domeInside === 'gores' || d.domeInside === 'coffers' ? Math.min(m(d.domeRibDepth), R * 0.12) : 0
  const tall = m(d.domeLantern), lr = tall > 1 ? Math.max(eye + 0.3, R * 0.13) : 0, stop = lr ? lr + 0.25 : eye ? eye + 0.3 : 0
  // One shell is seen from both sides, and is as much thicker as its coffers are deep. A second stands clear of the first.
  const over = shell + cut, half = two ? R + wall - 0.12 : Math.min(R + over, S); let high = two ? Math.max(half * d.domeOuterRise, rise + over + GAP) : rise + over
  const drawn = () => outline(half, high, spring + (two ? 0.3 : 0), two ? d.domeSwell / 100 : 0, stop)
  // A bulb draws in above its swell, and is raised until the first shell has room beneath it.
  let outer = drawn(); if (two) for (let i = 0; i < 40 && outer.some(([r, y]) => r < R && y < spring + archY(R, rise, r) + over + 0.1); i++) { high *= 1.06; outer = drawn() }
  const end = outer[outer.length - 1][1]
  const lantern = lr ? { r: lr, y: end, h: tall } : null, top = lantern ? end + tall : end + (stop ? 0.4 : 2.6)
  const made: Dome = { sides, faces, per, R, wall, S, ring, shelf, spring, rise, shell, deep: cut + shell * 0.5, eye, crown, outer, two, lantern, top, window: null, slit: null }
  if (count && drum > 1.5) {
    const room = sides ? (2 * R * Math.tan(Math.PI / sides)) / per : (2 * Math.PI * R) / faces, half = clamp((room * d.domeWindowWidth) / 2, 0.16, room / 2 - 0.12), lo = shelf + 0.45 + drum * 0.04, hi = spring - 0.35 - drum * 0.03
    if (d.domeWindowShape === 'round') { const r = Math.min(half, (hi - lo) / 2); made.window = planRose((lo + hi) / 2, r, r > 0.8 ? 8 : 6, 0, Math.min(0.16, r * 0.14)) }
    else { const h = Math.min(half, (hi - lo) * 0.45), up = Math.min(h * d.domeWindowRise, (hi - lo) * 0.6); made.window = planTracery(h, lo, hi - up, up / h, Math.max(1, Math.round(d.domeWindowLights)), Math.round(d.foils), Math.min(0.2, h * 0.22) * clamp(d.tracery, 0.5, 1.5)) }
  }
  if (lantern) { const h = lr * Math.tan(Math.PI / 8) * 0.68, lo = lantern.y + 0.55, hi = lantern.y + tall * 0.5; made.slit = planTracery(h, lo, hi - h * 1.5, 1.5, 1, 4, Math.min(0.09, h * 0.25)) }
  known.set(d, made); return made
}

/** Half width of the great arches at a height, from their springing to their crown. */
export function archHalf(g: Dims, y: number) {
  let a = 0, b = g.a; for (let q = 0; q < 32; q++) { const c = (a + b) / 2; if (archY(g.a, g.vaultRise, c) > y - g.spring) a = c; else b = c }
  return a
}
/**
 * The four triangles between the great arches. At each height the stone follows a circle through the edges of the arches, so that
 * it starts in the corners and closes to a ring at the crown, or to the drum's own sides where it has sides.
 * `u` runs across one of them and `v` up it. The arches are as thick as the wall, and so the stone leans in by half of that.
 */
export function pendentive(g: Dims, D: Dome, v: number, w = archHalf(g, g.spring + g.vaultRise * v)) {
  const p = g.a - (g.tw / 2) * v, edge = Math.hypot(p, w), from = Math.atan2(w, p)
  return { y: g.spring + g.vaultRise * v, p, w, at: (u: number): P2 => { const a = from + (Math.PI / 2 - 2 * from) * u, r = Math.max(edge, D.R * reach(D.sides, a)); return [Math.cos(a) * r, Math.sin(a) * r] } }
}
/** Height of the inner shell over a point, or null beyond it and within its eye. */
export function shellOver(D: Dome, x: number, z: number) {
  const r = Math.hypot(x, z) / reach(D.sides, Math.atan2(z, x)); return r > D.R ? null : r < D.eye ? D.crown : D.spring + archY(D.R, D.rise, r)
}
/** The line halfway through the wall and the shell, by which a point is indoors or out. The shader in view/materials.ts reads the same numbers. */
export function middle(D: Dome, d: { deep: number } = D) {
  const wall = D.R + D.wall * 0.5 + 0.02, half = D.R + d.deep, rise = D.rise + d.deep, round = rise < half, bow = round ? (half * half + rise * rise) / (2 * rise) : (half * half + rise * rise) / (2 * half)
  return { wall, bow, out: round ? 0 : bow - half, down: round ? bow - rise : 0, lamp: D.lantern ? D.lantern.r + 0.08 : 0, tip: D.lantern ? D.lantern.y + D.lantern.h * 0.55 : 0 }
}
/** True within the walls of the drum, under the inner shell, or in the lantern. */
export function within(D: Dome, x: number, y: number, z: number) {
  const q = Math.hypot(x, z) / reach(D.sides, Math.atan2(z, x)), M = middle(D); if (y < D.ring - 1) return false
  if (q < M.lamp && y < M.tip) return true
  return y < D.spring ? q < M.wall : q + M.out < M.bow && y < D.spring + Math.sqrt(M.bow ** 2 - (q + M.out) ** 2) - M.down
}
/** Air held above the level of the vaults, m³, for the echo. */
export function airIn(D: Dome) { let v = 0; for (let i = 0; i < 40; i++) { const r = ((i + 0.5) / 40) * D.R; v += 2 * Math.PI * r * (D.R / 40) * ((shellOver(D, r, 0) ?? D.crown) - D.ring) } return v * (D.sides ? (D.sides / Math.PI) * Math.tan(Math.PI / D.sides) : 1) }
