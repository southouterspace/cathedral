import * as THREE from 'three'
import { nicheAt, walled, type Niche, type Yard } from '../build/front'
import { robed } from '../build/figures'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { capital, lift, shaft } from '../build/pieces'
import { archPoints, ccw, foil, rollProfile } from '../build/shapes'
import { face } from '../heights/cut'
import type { Fit } from './design'

/**
 * Everything here is laid against a wall whose face is x = 0, with the room towards -x and the stone towards +x. z runs along
 * the wall. `at` says where that wall stands in its chapel.
 */
export interface Wall { at: THREE.Matrix4; /** The bare part of the wall, along z. */ z0: number; z1: number; /** How thick it is. */ thick: number; side?: Niche['wall'] }
/** A hollow in a wall: its outline as (z, y), and how deep it goes. The wall itself must be built with the outline cut out. */
export interface Hollow { outline: P2[]; depth: number }
export interface Work { hollows: Hollow[]; lay: () => void }

export const NONE: Work = { hollows: [], lay: () => {} }
export const both = (...w: Work[]): Work => ({ hollows: w.flatMap(x => x.hollows), lay: () => w.forEach(x => x.lay()) })

/** Top of the wall arcade, below the sills of the windows. */
export const DADO = 1.72
const BENCH = 0.42, PROUD = 0.13

/** The head of an arch from its left springing to its right, over a half width h. */
export function headOf(head: Fit['head'], h: number, sp: number, c = 0, seg = 8): P2[] {
  if (head !== 'cusped') return archPoints(h, h * (head === 'round' ? 1 : 1.45), sp, seg, c)
  // Three lobes: one springing at each side, and one over them.
  const r = h * 0.5, R = h * 0.54, up = h * 0.62, d = Math.hypot(r, up), a = (r * r - R * R + d * d) / (2 * d), q = Math.sqrt(r * r - a * a), ux = r / d, uy = up / d
  // Where the left lobe meets the upper one, on the outer side.
  const mx = -r + ux * a - uy * q, my = uy * a + ux * q, t0 = Math.atan2(my, mx + r), T0 = (Math.atan2(my - up, mx) + 2 * Math.PI) % (2 * Math.PI), out: P2[] = []
  for (let i = 0; i <= seg; i++) { const t = Math.PI + (t0 - Math.PI) * (i / seg); out.push([c - r + Math.cos(t) * r, sp + Math.sin(t) * r]) }
  for (let i = 1; i <= seg; i++) { const t = T0 + (Math.PI / 2 - T0) * (i / seg); out.push([c + Math.cos(t) * R, sp + up + Math.sin(t) * R]) }
  return [...out, ...out.slice(0, -1).reverse().map(([s, y]) => [2 * c - s, y] as P2)]
}
export const riseOf = (head: Fit['head'], h: number) => h * (head === 'round' ? 1 : head === 'pointed' ? 1.45 : 1.16)
const archway = (head: Fit['head'], h: number, foot: number, sp: number, c: number, seg = 8): P2[] => ccw([[c - h, foot], ...headOf(head, h, sp, c, seg), [c + h, foot]])

/** The back of each hollow, which closes the wall again behind it. */
function plug(b: MeshBuilder, hollows: Hollow[], thick: number) { for (const h of hollows) b.slab(walled(h.outline, []), h.depth, thick, 0, 1) }
/** The inner side of an arch, from x0 to x1. */
function lining(b: MeshBuilder, pts: P2[], x0: number, x1: number, middle: P2) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]]; face(b, [[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, c[1], c[0]], [x0, c[1], c[0]]], [0, middle[1] - (a[1] + c[1]) / 2, middle[0] - (a[0] + c[0]) / 2]) }
}

/** What stands along the foot of a wall: the arcade over its bench, with the basins or the cupboard in its arches. */
export function low(y: Yard, fit: Fit, w: Wall, use: 'plain' | 'piscina' | 'aumbry'): Work {
  const { p, coarse, d } = y, long = w.z1 - w.z0, has = fit.arcade === 'yes', wants = use === 'piscina' ? fit.piscina === 'yes' : use === 'aumbry' && fit.aumbry === 'yes'
  if (long < 0.5 || (!has && !wants)) return NONE
  const n = Math.max(1, Math.round(long / 0.74)), slot = long / n, h = slot * 0.4, rise = riseOf(fit.head, h), sp = DADO - 0.2 - rise, at = (i: number) => w.z0 + slot * (i + 0.5)
  // The basins take the middle pair of arches; the cupboard, in a north wall, takes the one nearest the altar.
  const mid = Math.max(0, Math.floor((n - 2) / 2)), taken = !wants ? [] : use === 'piscina' ? (n > 1 ? [mid, mid + 1] : [0]) : [n - 1]
  const first = has ? 0 : taken[0], last = has ? n - 1 : taken[taken.length - 1], sill = 0.84
  const hollows: Hollow[] = taken.map(i => ({ outline: archway(fit.head, h - 0.015, use === 'piscina' ? sill : 0.7, sp, at(i)), depth: use === 'piscina' ? 0.34 : 0.1 }))
  const lay = () => p.from(w.at, () => {
    const s = p.get('chapel', 'dressed'), z0 = w.z0 + slot * first, z1 = w.z0 + slot * (last + 1), foot = has ? BENCH : use === 'piscina' ? sill - 0.1 : 0.6
    plug(p.get('chapel', 'dressed'), hollows, w.thick)
    if (has) { s.box([-0.3, 0, z0], [0, BENCH - 0.07, z1]); s.box([-0.34, BENCH - 0.07, z0], [0, BENCH, z1]) }
    const ids = Array.from({ length: last - first + 1 }, (_, k) => first + k)
    // A skin of stone, open as a row of arches.
    s.slab(walled([[z0, foot], ...ids.flatMap(i => [[at(i) - h, foot] as P2, ...headOf(fit.head, h, sp, at(i), coarse ? 2 : 8), [at(i) + h, foot] as P2]), [z1, foot], [z1, DADO - 0.08], [z0, DADO - 0.08]], []), -PROUD, 0, 0, 1)
    if (coarse) return
    s.sweep([[-PROUD, DADO - 0.04, z0], [-PROUD, DADO - 0.04, z1]], [0, 1, 0], [[-0.06, -0.02], [-0.04, 0.05], [0, 0.075], [0.04, 0.05], [0.05, -PROUD]].map(([a, b]) => [a, -b] as P2))
    face(s, [[-PROUD - 0.06, DADO - 0.01, z0], [-PROUD - 0.06, DADO - 0.01, z1], [0, DADO + 0.05, z1], [0, DADO + 0.05, z0]], [0, 1, 0])
    for (const i of ids) s.sweep(lift(headOf(fit.head, h + 0.015, sp, at(i)), -PROUD), [1, 0, 0], rollProfile(0.03, 5))
    for (let i = first; i <= last + 1; i++) shaft(s, 0.036, foot, sp + 0.02, -PROUD - 0.045, Math.min(z1 - 0.06, Math.max(z0 + 0.06, w.z0 + slot * i)), { base: 0.09, cap: 0.13, seg: 8, leaves: 5, carving: d })
    for (const i of taken) if (use === 'piscina') {
      // A shelf that stands out from the wall, with a raised basin and its drain.
      s.box([-PROUD - 0.1, sill - 0.09, at(i) - h - 0.03], [0.02, sill, at(i) + h + 0.03])
      const r = Math.min(0.15, h * 0.62)
      s.lathe([[r * 1.12, sill], [r * 1.12, sill + 0.035], [r, sill + 0.05], [r * 0.86, sill + 0.04], [r * 0.5, sill + 0.014], [0.03, sill + 0.006]], 0.14, at(i), 18)
      p.get('chapel', 'iron').lathe([[0.032, sill + 0.007], [0, sill + 0.008]], 0.14, at(i), 8)
    } else {
      const door = archway(fit.head, h - 0.03, 0.72, sp, at(i)), oak = p.get('fitting', 'timber'), iron = p.get('fitting', 'iron')
      oak.slab(walled(door, []), 0.03, 0.08, 0, 1)
      for (const q of [-0.33, 0, 0.33]) oak.box([0.022, 0.73, at(i) + q * h * 2 - 0.006], [0.03, sp, at(i) + q * h * 2 + 0.006])
      for (const v of [0.86, sp - 0.04]) { iron.box([0.012, v - 0.018, at(i) - h + 0.03], [0.03, v + 0.018, at(i) + h * 0.62]); iron.lathe([[0.03, v - 0.03], [0.03, v + 0.03]], 0.022, at(i) - h + 0.035, 8) }
      iron.box([0.008, 0.97, at(i) + h * 0.5], [0.03, 1.09, at(i) + h * 0.76])
      iron.sweep(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return [0.0, 1.0 + Math.sin(a) * 0.04, at(i) + h * 0.63 + Math.cos(a) * 0.04] as Vec3 }), [1, 0, 0], rollProfile(0.007, 4), true)
    }
  })
  return { hollows, lay }
}

/** A pinnacle no thicker than a wrist: a square post, four small gables and a spirelet with a bud on it. */
function needle(b: MeshBuilder, x: number, z: number, y0: number, h: number, r: number) {
  const y1 = y0 + h * 0.38
  b.box([x - r, y0, z - r], [x + r, y1, z + r]); b.frustum([x, z], [r * 1.25, r * 1.25], y1, [r, r], y1 + r * 0.5)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.frustum([x + dx * r, z + dz * r], [dx ? 0.01 : r, dz ? 0.01 : r], y1 + r * 0.3, [0.004, 0.004], y1 + r * 2.2)
  b.frustum([x, z], [r * 0.85, r * 0.85], y1 + r * 0.5, [0.01, 0.01], y0 + h)
  b.lathe([[0.01, y0 + h - 0.03], [r * 0.45, y0 + h], [r * 0.4, y0 + h + r * 0.45], [0, y0 + h + r * 0.8]], x, z, 7)
}

/** A gable of stone with hooks of leaves up its sides and a flower on its peak, over an arch at x0. */
function gable(y: Yard, fit: Fit, half: number, foot: number, peak: number, x0: number, x1: number, hole: P2[], c: number, part: 'chapel' | 'fitting' = 'chapel') {
  const { p, coarse } = y, s = p.get(part, 'dressed'), flat = peak - foot < 0.12, over: P2[] = flat ? [[c - half, peak], [c + half, peak]] : [[c - half, foot + 0.04], [c, peak], [c + half, foot + 0.04]]
  // The arch comes down to the foot of the gable, or is a hole within it.
  const inside = hole.filter(q => q[1] >= foot - 1e-6)
  s.slab(walled([[c - half, foot], ...inside, [c + half, foot], ...[...over].reverse()], []), x0, x1, 0, 1)
  if (coarse) return
  const at = x0 - 0.01, run = lift(over, at)
  if (flat) { s.sweep(run, [1, 0, 0], [[-0.05, -0.02], [-0.05, 0.05], [0.04, 0.08], [0.1, -0.02]]); return }
  for (const k of [0, 1]) {
    const [a, b] = [over[k], over[k + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((len / 0.2) * fit.leaves), nz = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len
    s.sweep(lift([a, b], at), [1, 0, 0], [[-0.045, -0.03], [-0.045, 0.03], [0, 0.055], [0.05, 0.03], [0.09, -0.03]])
    for (let i = 1; i < n; i++) { const t = i / n, z = a[0] + (b[0] - a[0]) * t + nz * 0.075, v = a[1] + (b[1] - a[1]) * t + ny * 0.075; s.lathe([[0, v - 0.05], [0.032, v - 0.02], [0.045, v + 0.02], [0.02, v + 0.045], [0, v + 0.05]], at + 0.02, z, 6) }
  }
  // A trefoil sunk in the gable, where there is room over the arch.
  const crown = Math.max(...hole.map(q => q[1])), room = Math.min((peak - crown) * 0.24, half * 0.3)
  if (room > 0.07) s.sweep(lift(foil(c, crown + (peak - crown) * 0.36, room, 3, 5), x0), [1, 0, 0], rollProfile(room * 0.16, 4), true)
  s.lathe([[0.03, peak], [0.028, peak + 0.1], [0.075, peak + 0.15], [0.085, peak + 0.21], [0.03, peak + 0.26], [0.02, peak + 0.31], [0, peak + 0.33]], at + 0.03, c, 8)
}

/** The ground behind a figure: plain, painted blue with gold stars, or gilded. */
function ground(y: Yard, fit: Fit, h: number, foot: number, top: number, head: P2[], x: number, c: number) {
  if (fit.back === 'stone') return
  const { p } = y
  p.get('chapel', fit.back === 'blue' ? 'azure' : 'gold').slab(walled([[c - h, foot], ...head, [c + h, foot]], []), x - 0.012, x + 0.004, 0, 1)
  if (fit.back !== 'blue' || y.coarse) return
  const g = p.get('chapel', 'gold'), gap = 0.19
  for (let j = 0; foot + 0.12 + j * gap * 0.87 < top; j++) for (let i = -4; i <= 4; i++) {
    const z = i * gap + (j % 2) * gap * 0.5, v = foot + 0.12 + j * gap * 0.87, X = x - 0.016
    if (Math.abs(z) > h - 0.05) continue
    for (const a of [0, Math.PI / 4]) { const q = (k: number, r: number): Vec3 => [X, v + Math.sin(a + (k * Math.PI) / 2) * r, c + z + Math.cos(a + (k * Math.PI) / 2) * r]; face(g, [q(0, 0.03), q(1, 0.009), q(2, 0.03), q(3, 0.009)], [-1, 0, 0]); face(g, [q(0, 0.009), q(1, 0.03), q(2, 0.009), q(3, 0.03)], [-1, 0, 0]) }
  }
}

/** How much a niche must shrink to stand on a wall this long. Below 0.65 it is left out. */
export const squeeze = (fit: Fit, long: number) => Math.min(1, (long - 0.06) / (fit.width + (fit.statues === 'framed' ? 0.36 : 0.2)))
export const LEAST = 0.65

/** A saint on a wall, in a frame that stands out from it or in a hollow cut into it. */
export function saint(y: Yard, fit: Fit, w: Wall, top: number): Work {
  const long = w.z1 - w.z0, k = squeeze(fit, long); if (fit.statues === 'none' || k < LEAST) return NONE
  const { p, d, coarse, niches } = y, cut = fit.statues === 'cut', c = (w.z0 + w.z1) / 2, foot = fit.arcade === 'yes' ? Math.max(DADO + 0.6, fit.foot) : fit.foot, h = (fit.width * k) / 2
  const tall = Math.min(fit.height, top - foot - 0.4); if (tall < 1.4) return NONE
  // The peak of the gable takes what the figure leaves; the figure fills the arch to just below its crown.
  const rise = riseOf(fit.head, h), steep = h * 1.5 * fit.gable, figure = Math.min(tall - rise * 0.45 - Math.max(0.12, steep) - 0.05, h * 4.4), sp = foot + figure * 0.94 - rise * 0.35, crown = sp + rise, peak = Math.min(foot + tall, crown + Math.max(0.1, steep * 0.75))
  if (figure < 0.9) return NONE
  const deep = cut ? Math.min(fit.depth, w.thick - 0.35) : 0, head = headOf(fit.head, h, sp, c, coarse ? 3 : 10), D = Math.max(0.3, fit.depth), hollows: Hollow[] = cut ? [{ outline: ccw([[c - h, foot], ...head, [c + h, foot]]), depth: deep }] : []
  const sx = cut ? Math.min(0.06, deep - 0.26) : -D * 0.52
  niches.push({ ...nicheAt(w.at.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(sx, foot + 0.02, c)), Math.min(2.2, figure), 'saint'), wall: w.side })
  const lay = () => p.from(w.at, () => {
    const s = p.get('chapel', 'dressed'), out = cut ? 0.24 : D, hw = h + (cut ? 0.1 : 0.18)
    plug(s, hollows, w.thick)
    ground(y, fit, h, foot, sp + rise * 0.6, headOf(fit.head, h * 0.99, sp, c), cut ? deep : 0, c)
    // The bracket under the feet, with a ring of leaves.
    s.box([-out, foot - 0.08, c - (cut ? h * 0.8 : hw)], [0, foot, c + (cut ? h * 0.8 : hw)])
    if (coarse) { if (!cut) s.box([-D, sp, c - hw], [0, crown + 0.1, c + hw]); return }
    const r = Math.min(h * 0.55, out * 0.6)
    capital(s, r, foot - 0.42, 0.34, -out * 0.3, c, 18, 9, d); s.lathe([[0, foot - 0.66], [0.05, foot - 0.64], [0.07, foot - 0.58], [0.045, foot - 0.53], [r * 0.7, foot - 0.47], [r * 1.1, foot - 0.43]], -out * 0.3, c, 14)
    s.sweep([[-out, foot - 0.1, c - (cut ? h * 0.8 : hw)], [-out, foot - 0.1, c + (cut ? h * 0.8 : hw)]], [0, 1, 0], [[-0.07, 0.02], [-0.04, -0.02], [0, -0.03], [0.02, 0.02]])
    if (cut) {
      const jamb: P2[] = [[c - h, foot], ...head, [c + h, foot]]
      s.sweep(lift(jamb, 0), [1, 0, 0], rollProfile(0.045, 7)); s.sweep(lift([[c - h - 0.07, foot], ...headOf(fit.head, h + 0.07, sp, c, 10), [c + h + 0.07, foot]], 0), [1, 0, 0], rollProfile(0.022, 5))
      if (fit.gable > 0.05) gable(y, fit, hw, sp, peak, -0.09, 0, headOf(fit.head, h + 0.02, sp, c, 10), c)
      for (let i = 0; i < Math.min(2, fit.shafts); i++) for (const e of [1, -1]) shaft(s, 0.03, foot, sp, -0.03 - i * 0.001, c + e * (h + 0.05 + i * 0.075), { base: 0.1, cap: 0.13, seg: 8, leaves: 5, carving: d })
    } else {
      // Posts, or little shafts, carry a canopy with its own small vault.
      for (const e of [1, -1]) {
        const z = c + e * (h + 0.09)
        if (fit.shafts < 1) s.box([-D, foot, z - 0.08], [-D + 0.14, sp, z + 0.08])
        else for (let i = 0; i < fit.shafts; i++) shaft(s, 0.042, foot, sp, -D + 0.07 + i * Math.min(0.15, (D - 0.14) / fit.shafts), z, { base: 0.12, cap: 0.17, seg: 9, leaves: 6, carving: d })
        s.box([-D, sp, Math.min(z - 0.085, z + 0.085)], [0, sp + 0.09, Math.max(z - 0.085, z + 0.085)])
        needle(s, -D + 0.08, z, sp + 0.09, Math.max(0.6, (peak - sp) * 0.95), 0.07)
        face(s, [[-D + 0.1, sp + 0.09, c + e * hw], [0, sp + 0.09, c + e * hw], [0, sp + 0.13, c + e * hw], [-D + 0.1, sp + 0.13, c + e * hw]], [0, 0, e])
        // The roof of the canopy runs back to the wall.
        face(s, [[-D + 0.1, sp + 0.13, c + e * hw], [0, sp + 0.13, c + e * hw], [0, Math.max(sp + 0.13, peak - 0.02), c], [-D + 0.1, Math.max(sp + 0.13, peak - 0.02), c]], [0, 1, e])
      }
      gable(y, fit, hw, sp + 0.09, Math.max(peak, crown + 0.08), -D, -D + 0.12, headOf(fit.head, h, sp, c, 10), c)
      lining(s, headOf(fit.head, h, sp, c, 10), -D, 0, [c, sp]); s.sweep(lift(headOf(fit.head, h, sp, c, 10), -D), [1, 0, 0], rollProfile(0.035, 6))
    }
    if (fit.candle === 'yes') {
      const x = -out - 0.2, v = foot - 0.3, iron = p.get('fitting', 'iron')
      iron.box([x, v - 0.012, c - 0.012], [0, v + 0.012, c + 0.012]); iron.lathe([[0.01, v], [0.02, v + 0.03], [0.075, v + 0.05], [0.08, v + 0.07], [0.012, v + 0.06]], x, c, 10)
      p.get('fitting', 'wax').lathe([[0.024, v + 0.06], [0.022, v + 0.25], [0, v + 0.25]], x, c, 7); p.get('fitting', 'flame').lathe([[0, v + 0.25], [0.015, v + 0.28], [0.019, v + 0.31], [0, v + 0.385]], x, c, 6)
    }
  })
  return { hollows, lay }
}

/** The least length of wall a tomb needs. */
export const TOMB = 2.7
/** A tomb: a chest with the dead lying on it, under an arch cut into the wall and a gable. */
export function tomb(y: Yard, fit: Fit, w: Wall, top: number): Work {
  const long = w.z1 - w.z0; if (fit.tomb !== 'yes' || long < TOMB) return NONE
  const { p, coarse, d } = y, c = (w.z0 + w.z1) / 2, h = 1.12, rise = riseOf(fit.head, h), deep = Math.min(0.5, w.thick - 0.3), sp = Math.max(1.35, Math.min(1.75, top - 1.2 - rise)), crown = sp + rise, peak = Math.min(top - 0.3, crown + Math.max(0.1, h * 0.95 * fit.gable)), hollows: Hollow[] = [{ outline: archway(fit.head, h, 0.02, sp, c, coarse ? 3 : 12), depth: deep }]
  const lay = () => p.from(w.at, () => {
    const s = p.get('chapel', 'dressed'), x0 = -0.42, hi = 0.78
    plug(s, hollows, w.thick)
    ground(y, fit, h, 0.9, sp + rise * 0.6, headOf(fit.head, h * 0.99, sp, c), deep, c)
    s.box([x0 - 0.06, 0, c - h - 0.02], [deep, 0.12, c + h + 0.02]); s.box([x0 + 0.09, 0.12, c - h + 0.03], [deep, hi - 0.1, c + h - 0.03]); s.box([x0 - 0.02, hi - 0.1, c - h], [deep, hi, c + h])
    if (coarse) return
    // Small arches along the front of the chest.
    const n = 6, q = (2 * h - 0.06) / n, z = (i: number) => c - h + 0.03 + q * (i + 0.5), a = q * 0.38, s0 = 0.18, s1 = hi - 0.16 - riseOf('cusped', a)
    s.slab(walled([[c - h + 0.03, 0.12], [c + h - 0.03, 0.12], [c + h - 0.03, hi - 0.1], [c - h + 0.03, hi - 0.1]], Array.from({ length: n }, (_, i) => archway('cusped', a, s0, s1, z(i), 5))), x0 + 0.02, x0 + 0.09, 0, 1)
    for (let i = 0; i < n; i++) s.sweep(lift(headOf('cusped', a, s1, z(i), 5), x0 + 0.02), [1, 0, 0], rollProfile(0.014, 4))
    // Head to the west and feet to the east, so as to rise facing the dawn.
    const lie = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)).setPosition(0.02, hi + 0.13, c + 0.92)
    p.from(lie, () => robed(p.get('figure', 'dressed'), 1.75, { plinth: false, seed: 2 }))
    s.box([-0.2, hi, c - 1.02], [0.24, hi + 0.11, c - 0.62])
    s.frustum([0.02, c + 0.95], [0.22, 0.09], hi, [0.17, 0.06], hi + 0.24)
    const jamb: P2[] = [[c - h, hi], ...headOf(fit.head, h, sp, c, 14), [c + h, hi]]
    s.sweep(lift(jamb, 0), [1, 0, 0], rollProfile(0.07, 7)); s.sweep(lift([[c - h - 0.11, hi], ...headOf(fit.head, h + 0.11, sp, c, 14), [c + h + 0.11, hi]], 0), [1, 0, 0], rollProfile(0.035, 5))
    gable(y, fit, h + 0.2, sp, Math.max(peak, crown + 0.1), -0.14, 0, headOf(fit.head, h + 0.04, sp, c, 14), c)
    for (const e of [1, -1]) { shaft(s, 0.05, 0, sp, -0.09, c + e * (h + 0.12), { base: 0.14, cap: 0.2, seg: 9, leaves: 6, carving: d }); needle(s, -0.09, c + e * (h + 0.14), sp, Math.max(0.8, (peak - sp) * 0.9), 0.08) }
  })
  return { hollows, lay }
}

/** A wall from z0 to z1 and up to `top`, with its hollows cut out. Its room lies towards -x. */
export function wallWith(y: Yard, part: 'chapel' | 'aisle', w: Wall, z0: number, z1: number, top: number, work: Work, holes: P2[][] = []) {
  y.p.from(w.at, () => y.p.get(part, 'wall').slab(walled([[z0, 0], [z1, 0], [z1, top], [z0, top]], [...holes, ...work.hollows.map(h => h.outline)]), 0, w.thick, 0, 1)); work.lay()
}
