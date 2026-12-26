import * as THREE from 'three'
import { archY, m, type BayDesign } from '../model/params'
import type { Tower } from '../belfry/design'
import { lay, type Plan } from '../model/plan'
import { MATERIALS } from '../structure/materials'
import { stoneOf } from './stone'
import { robed } from './figures'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import { addWindow, blindTracery, lift, shaft, type Pieces } from './pieces'
import { archPoints, ccw, foil, opening, planRose, planTracery, poly, rollProfile, type TraceryPlan } from './shapes'

/** A place made for a statue: where it stands, which way it faces, how tall it may be, and who belongs there. */
export interface Niche { x: number; y: number; z: number; turn: number; height: number; role: 'jamb' | 'trumeau' | 'king' | 'mary' | 'john' | 'altar' | 'angel' | 'majesty'; at?: string }
export interface Yard { d: BayDesign; l: Plan; p: Pieces; coarse: boolean; niches: Niche[]; /** The belfry brings its own bells and louvres. */ hung?: boolean }

const move = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
const square = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
export const walled = (outline: P2[], holes: P2[][]) => { const s = poly(new THREE.Shape(), ccw(outline)); for (const h of holes) s.holes.push(poly(new THREE.Path(), h)); return s }

/** A wall standing on the ground from z0 to z1, open at the foot where each door stands. `over` runs along its top from z1 back to z0. */
const pierced = (z0: number, z1: number, doors: P2[][], over: P2[], holes: P2[][] = []) => walled([[z0, 0], ...doors.flatMap(d => (d[0][0] < d[d.length - 1][0] ? d : [...d].reverse())), [z1, 0], ...over], holes)
const arched = (c: number, h: number, sp: number, rise: number, seg: number): P2[] => [[c - h, 0], ...archPoints(h, rise, sp, seg, c), [c + h, 0]]
const flat = (c: number, h: number, top: number): P2[] => [[c - h, 0], [c - h, top], [c + h, top], [c + h, 0]]

/** A row of blind arches standing proud of a wall face at x, deep enough to hold a shadow. */
export function arcade(b: MeshBuilder, z0: number, z1: number, y0: number, y1: number, x: number, n: number, deep = 0.24, coarse = false) {
  if (coarse || n < 1 || z1 - z0 < 0.4 || y1 - y0 < 1) return
  const w = (z1 - z0) / n / 2, h = w * 0.76, rise = Math.min(h * 1.7, (y1 - y0) * 0.45), foot = y0 + 0.3, sp = y1 - 0.24 - rise, at = (i: number) => z0 + w * (2 * i + 1), ids = Array.from({ length: n }, (_, i) => i)
  b.slab(walled(square(z0, y0, z1, y1), ids.map(i => opening(h, foot, sp, rise, 8, at(i)))), x, x + deep, 0, 1)
  for (const i of ids) {
    b.sweep(lift([[at(i) - h, foot], ...archPoints(h, rise, sp, 8, at(i)), [at(i) + h, foot]], x + deep), [1, 0, 0], rollProfile(Math.min(0.075, h * 0.16), 5))
    // A trefoil hangs in the head of each.
    const f = h * 0.5; if (h > 0.3) b.sweep(lift(foil(at(i), sp + rise * 0.2, f, 3, 5), x + 0.02), [1, 0, 0], rollProfile(h * 0.09, 4), true)
  }
}

/** A little house of stone for an angel, open on every side, under its own spire. */
function tabernacle({ p, d, niches, coarse }: Yard, x: number, z: number, y0: number, r: number, place: THREE.Matrix4) {
  const c = p.get('buttress', 'dressed'), tall = r * 3.6
  if (coarse) return c.box([x - r, y0, z - r], [x + r, y0 + tall * 1.3, z + r])
  c.box([x - r * 1.1, y0 - 0.3, z - r * 1.1], [x + r * 1.1, y0, z + r * 1.1])
  for (const a of [1, -1]) for (const b of [1, -1]) shaft(c, r * 0.11, y0, y0 + tall * 1.12, x + a * r * 0.86, z + b * r * 0.86, { base: 0.12, cap: 0.22, seg: 6, leaves: 4, carving: d })
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.frustum([x + dx * r * 0.9, z + dz * r * 0.9], [dx ? 0.07 : r, dz ? 0.07 : r], y0 + tall * 1.12, [dx ? 0.05 : 0.03, dz ? 0.05 : 0.03], y0 + tall * 1.12 + r * 1.9)
  c.box([x - r, y0 + tall * 1.12, z - r], [x + r, y0 + tall * 1.2, z + r])
  spike(c, x, z, y0 + tall * 1.2, y0 + tall * 1.2 + r * 5.4, r * 0.86, d.crockets, 8, 4)
  const at = move(x, y0, z); niches.push(slot(place.clone().multiply(at), tall * 0.98, 'angel'))
  p.from(at, () => robed(p.get('figure', 'dressed'), tall * 0.98, { wings: true, seed: Math.round(z * 3) }))
}

/** A small steep roof of stone with leafy hooks up its corners and a flower on top. Stands on y0. */
export function pinnacle(b: MeshBuilder, x: number, z: number, y0: number, h: number, r: number, crockets: number, coarse: boolean) {
  const body = h * 0.4
  b.box([x - r, y0, z - r], [x + r, y0 + body, z + r])
  b.frustum([x, z], [r * 1.14, r * 1.14], y0 + body, [r * 0.9, r * 0.9], y0 + body + r * 0.3)
  if (coarse) return b.frustum([x, z], [r * 0.9, r * 0.9], y0 + body, [0.03, 0.03], y0 + h)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.frustum([x + dx * r * 0.98, z + dz * r * 0.98], [dx ? r * 0.12 : r, dz ? r * 0.12 : r], y0 + body - r * 0.1, [dx ? r * 0.06 : 0.02, dz ? r * 0.06 : 0.02], y0 + body + r * 1.9)
  spike(b, x, z, y0 + body + r * 0.3, y0 + h, r * 0.98, crockets, 8, 4)
}

/** Eight-sided spirelet, or a great spire when r is large. */
export function spike(b: MeshBuilder, x: number, z: number, y0: number, y1: number, r: number, crockets: number, seg = 8, ridges = 8) {
  const tip = Math.min(0.12, r * 0.12), k = Math.max(0.35, Math.min(2.2, r * 0.32))
  b.lathe([[r, y0], [tip, y1 - k], [k * 0.5, y1 - k * 0.8], [k * 0.55, y1 - k * 0.45], [tip, y1 - k * 0.2], [tip * 0.6, y1], [0, y1 + k * 0.25]], x, z, seg)
  const gap = Math.max(0.5, Math.min(1.9, r * 0.45)), n = Math.floor(((y1 - y0) / gap) * crockets), c = Math.max(0.1, Math.min(0.42, r * 0.09))
  for (let i = 1; i < n; i++) for (let j = 0; j < ridges; j++) {
    const t = i / n, a = (j / ridges) * Math.PI * 2, q = r + (tip - r) * t + c * 0.5, y = y0 + (y1 - k - y0) * t
    b.lathe([[0, y - c], [c, y - c * 0.3], [c * 1.15, y + c * 0.5], [0, y + c * 1.3]], x + Math.cos(a) * q, z + Math.sin(a) * q, 5)
  }
}

/**
 * A gabled doorway cut back in steps through the wall, facing +x. Its floor is y = 0 and its wall stands at x = 0.
 * `w` is half the width of its mouth, `lintel` the height of the doors.
 */
function portal(y: Yard, zc: number, w: number, lintel: number, depth: number, place: THREE.Matrix4, main: boolean, under = Infinity) {
  const out = move(y.l.front, 0, 0)
  y.p.from(out, () => mouthOf(y, zc, w, lintel, depth, place.clone().multiply(out), main, under))
}
function mouthOf({ d, p, coarse, niches }: Yard, zc: number, w: number, lintel: number, depth: number, frame: THREE.Matrix4, main: boolean, under: number) {
  const n = Math.max(1, Math.round(d.portalOrders)), door = w * 0.56, st = (w - door) / n, dx = depth / n, ratio = 1.32, wall = p.get('portal', 'wall'), cut = p.get('portal', 'dressed')
  const W = w + 0.55, crown = lintel + w * ratio + 0.5, gable = crown + Math.max(w * 0.3, Math.min(w * 1.15, under - crown)) * d.portalGable
  for (let i = 0; i < n; i++) {
    const h = door + st * (i + 0.35), x = i * dx
    wall.slab(pierced(zc - W, zc + W, [arched(zc, h, lintel, h * ratio, coarse ? 3 : 14)], [[zc + W, crown + 0.4], [zc - W, crown + 0.4]]), x, x + dx, 0, 1)
  }
  // The gable over the mouth, with its own trefoil and a cross at the peak.
  if (d.portalGable > 0.05) {
    const x = depth - 0.45
    const eye = foil(zc, crown + (gable - crown) * 0.36, Math.min(w * 0.3, (gable - crown) * 0.24), 3)
    wall.slab(walled([[zc - W, crown + 0.4], [zc + W, crown + 0.4], [zc, gable + 0.4]], (gable - crown) > 1.2 ? [eye] : []), x, depth)
    // Its roof runs back to the wall.
    const lead = p.get('roof', 'lead')
    for (const k of [1, -1]) {
      const e: Vec3[] = [[-0.1, crown + 0.42, zc + k * (W + 0.05)], [depth - 0.05, crown + 0.42, zc + k * (W + 0.05)], [depth - 0.05, gable + 0.42, zc], [-0.1, gable + 0.42, zc]]
      if (k > 0) lead.quad(e[0], e[1], e[2], e[3]); else lead.quad(e[1], e[0], e[3], e[2])
    }
    if (!coarse) {
      for (const k of [1, -1]) {
        cut.sweep([[depth, crown + 0.35, zc + k * (W + 0.12)], [depth, gable + 0.5, zc]], [1, 0, 0], [[-0.28, -0.1], [-0.28, 0.12], [0, 0.26], [0.16, 0.12], [0.16, -0.1]].map(([a, b]) => [a, b * k] as P2))
        const len = Math.hypot(W, gable - crown), c = Math.floor((len / 0.62) * d.crockets)
        for (let i = 1; i < c; i++) { const t = i / c, y = crown + 0.4 + (gable - crown) * t + 0.22; cut.lathe([[0, y - 0.14], [0.13, y - 0.04], [0.16, y + 0.08], [0, y + 0.2]], depth - 0.05, zc + k * (W + 0.12) * (1 - t), 6) }
      }
      cut.lathe([[0.1, gable + 0.4], [0.08, gable + 0.9], [0.28, gable + 1.05], [0.3, gable + 1.25], [0.08, gable + 1.4], [0.05, gable + 1.6], [0, gable + 1.7]], depth - 0.1, zc, 8)
      for (const k of [1, -1]) pinnacle(cut, depth - 0.35, zc + k * (W + 0.1), crown - 0.4, 3.6 + w * 0.5, 0.36, d.crockets, false)
    }
  }
  if (coarse) return
  // Colonnettes, statues and their canopies in the angle of every step.
  const plinth = 1.15, tall = Math.min(2.6, (lintel - plinth) * 0.74)
  for (let i = 0; i < n; i++) {
    const h = door + st * (i + 0.35), x = (i + 1) * dx, r = Math.min(st, dx) * 0.22
    for (const k of [1, -1]) {
      const z = zc + k * (h + st * 0.45), xs = Math.min(depth - r, x + r * 0.9)
      if (i === n - 1) continue
      cut.lathe([[r * 2.2, 0], [r * 2.2, plinth - 0.25], [r * 1.5, plinth - 0.12], [r * 1.9, plinth]], xs, z, 8)
      const face = k > 0 ? Math.PI * 0.72 : -Math.PI * 0.72, at = move(xs + r * 0.4, plinth, z, face + (k > 0 ? -Math.PI * 0.22 : Math.PI * 0.22))
      niches.push(slot(frame.clone().multiply(at), tall, 'jamb'))
      const y = plinth + tall + 0.12
      cut.lathe([[r * 1.2, y], [r * 2.4, y + 0.12], [r * 2.5, y + 0.34], [r * 1.6, y + 0.46], [r * 1.1, lintel - 0.05], [r * 1.9, lintel + 0.05], [r * 1.9, lintel + 0.16], [0, lintel + 0.16]], xs, z, 8)
    }
    // Voussoirs: a roll, and a company of angels climbing the arch.
    const q = h + st * 0.5, arc = lift(archPoints(q, q * ratio, lintel, 18, zc), Math.min(depth - 0.05, x))
    cut.sweep(arc, [1, 0, 0], rollProfile(r * 0.75, 6)); cut.sweep(lift(archPoints(h + 0.03, (h + 0.03) * ratio, lintel, 18, zc), x - dx * 0.02), [1, 0, 0], rollProfile(0.07, 5))
    if (i < n - 1) {
      const count = Math.max(4, Math.round(q * 1.9)), size = Math.min(1, st * 1.75), line = archPoints(q, q * ratio, lintel, 40, zc)
      for (let j = 1; j < count * 2; j += 2) {
        const f = (j / (count * 2)) * 80, a = line[Math.floor(f)], b = line[Math.min(80, Math.floor(f) + 1)], up = j < count ? 1 : -1, lean = Math.atan2((b[0] - a[0]) * up, (b[1] - a[1]) * up)
        p.from(new THREE.Matrix4().makeRotationX(lean).multiply(move(0, -size / 2, 0)).premultiply(move(Math.min(depth - 0.1, x + 0.1), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2)), () => robed(p.get('figure', 'dressed'), size, { seed: j, wings: i % 2 === 0, plinth: true }))
      }
    }
  }
  // Tympanum: the Lord in glory between the four living creatures, over the Apostles on the lintel.
  const h = door + st * 0.35, face = 0.14, field = opening(h - 0.02, lintel, lintel + 0.01, h * ratio - 0.02, 14, zc)
  const angel = (tall: number, seed: number) => { const b = p.get('figure', 'dressed'); robed(b, tall, { wings: true, halo: b, plinth: false, seed }) }
  const sit = (y: number, tall: number) => niches.push(slot(frame.clone().multiply(move(face + 0.16 * tall, y, zc)), tall, 'majesty'))
  cut.slab(walled(field, []), 0, face, 0, 1)
  cut.box([0, lintel - 0.34, zc - h], [face + 0.12, lintel + 0.04, zc + h])
  const rise = h * ratio
  if (main) {
    const cy = lintel + rise * 0.42, R = rise * 0.34
    const mandorla: Vec3[] = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [face + 0.02, cy + Math.sin(a) * R, zc + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 1.35 * R * 0.62] })
    cut.sweep(mandorla.slice(0, 32), [1, 0, 0], rollProfile(0.055, 5), true)
    sit(cy - R * 0.9, R * 1.72)
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.from(move(face + 0.02, cy + b * R * 0.46 - 0.36, zc + a * h * (b > 0 ? 0.42 : 0.62)), () => angel(b > 0 ? 0.95 : 1.15, a + b * 2))
  } else {
    sit(lintel + 0.05, rise * 0.7)
    for (const k of [1, -1]) p.from(move(face + 0.03, lintel + 0.08, zc + k * h * 0.5), () => angel(rise * 0.4, 2 + k))
  }
  // Doors of oak on iron straps, standing open, and in the great door a pillar with the Lord teaching.
  const leaf = h * 0.95, post = main && w > 2.2 ? 0.26 : 0
  if (post) {
    cut.box([-0.35, 0, zc - post], [0.12, lintel - 0.3, zc + post]); cut.frustum([0.05, zc], [0.42, post + 0.12], 0, [0.36, post + 0.06], 0.9)
    const at = move(0.3, 0.9, zc); niches.push(slot(frame.clone().multiply(at), Math.min(2.5, lintel - 1.7), 'trumeau'))
  }
  for (const k of [1, -1]) p.from(move(-0.5, 0, zc + k * (h - 0.04), k > 0 ? Math.PI - 0.16 : -Math.PI + 0.16), () => {
    const wide = (leaf - post) * 0.98, t = 0.09
    const o = p.get('fitting', 'timber'), f = p.get('fitting', 'iron')
    o.box([0, 0.02, -t], [wide, lintel - 0.36, t])
    for (let i = 0; i <= 5; i++) o.box([(wide * i) / 5 - 0.02, 0.02, -t - 0.02], [(wide * i) / 5 + 0.02, lintel - 0.36, t + 0.02])
    for (const y of [0.7, lintel * 0.42, lintel * 0.78]) f.box([0, y - 0.05, -t - 0.035], [wide * 0.92, y + 0.05, t + 0.035])
  })
}

const slot = (at: THREE.Matrix4, height: number, role: Niche['role']): Niche => {
  const e = at.elements
  return { x: e[12], y: e[13], z: e[14], turn: Math.atan2(-e[2], e[0]), height, role }
}
export const nicheAt = slot

/** Where the rose of an end wall stands, under the curve of the vault, and the lancets beneath it. */
export function ends(d: BayDesign, l: Plan, kind: 'west' | 'transept') {
  const g = l.g, half = g.va - 0.35, R = Math.max(1, Math.min(half * 0.97, half * d.roseSize)), under = (z: number) => g.spring + archY(g.va, g.vaultRise, z) - 0.55
  let cy = g.H - R - 0.5
  const fits = () => { for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI, z = Math.cos(a) * R, y = cy + Math.sin(a) * R; if (y > under(z)) return false } return true }
  while (cy > g.arcadeTop * 0.6 + R && !fits()) cy -= 0.1
  const bar = 0.08 + 0.1 * d.tracery, rose = planRose(cy, R, d.rosePetals, Math.round(d.roseRings), bar)
  // A row of lancets fills the wall between the door and the rose.
  const west = kind === 'west', lintel = Math.min(g.arcadeTop * 0.42, 6.2) * (west ? 1 : 0.8), mouth = west ? Math.min(g.a + g.tw / 2 - 0.75, g.a * 0.78) : g.a * 0.52
  // The porch of an arm keeps below its lancets, or they would look out on its back.
  const foot = west ? g.triTop : lintel + mouth * 1.32 + 1.5 + mouth * 0.3 * d.portalGable, room = cy - R - 0.7 - foot, n = kind === 'west' ? 0 : room > 2 ? 5 : 0
  const w = (half * 0.92) / Math.max(1, n), lancet = n ? planTracery(w - 0.28, foot, foot + room - (w - 0.28) * 1.4, 1.4, 1, 4, 0.14) : null
  return { rose, lancet, lancets: Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 2 * w), lintel, mouth, R, cy, bar }
}

/** The end wall of an arm, seen from outside, built facing +x with its inner face at x = 0. */
export function front(y: Yard, kind: 'west' | 'transept', place: THREE.Matrix4) {
  const { d, l, p, coarse } = y, g = l.g, west = kind === 'west', T = l.front, e = ends(d, l, kind), xo = g.a + g.tw / 2, seg = coarse ? 3 : 18
  const wall = p.get('wall', 'wall'), cut = p.get('wall', 'dressed'), mouth = e.mouth, door = mouth * 0.56 + 0.02, aTop = g.arcadeTop + 0.6, rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55)
  const round = (R: number): P2[] => Array.from({ length: coarse ? 14 : 48 }, (_, i) => { const a = (i / (coarse ? 14 : 48)) * Math.PI * 2; return [Math.cos(a) * R, e.cy + Math.sin(a) * R] as P2 })
  const peak = g.wallTop + g.roofRise + 0.9, open = e.lancet ? e.lancets.map(c => opening(e.lancet!.half, e.lancet!.sill, e.lancet!.spring, e.lancet!.rise, coarse ? 3 : 10, c)) : []
  wall.slab(pierced(-xo, xo, [flat(0, door, e.lintel)], [[xo, g.wallTop], [0, peak], [-xo, g.wallTop]], [round(e.R), ...open]), 0, T, 0, 1)
  addRose(y, e.rose, T * 0.45, west ? 'rose' : 'rose2')
  // Splayed rings frame the wheel, inside and out.
  if (!coarse) for (const [x, s] of [[0, -1], [T, 1]]) for (let i = 0; i < 3; i++) cut.sweep(round(e.R + 0.1 + i * 0.2).map(([a, b]) => [x + s * (0.02 - i * 0.02), b, a] as Vec3), [1, 0, 0], rollProfile(0.11, 6), true)
  if (e.lancet) for (const c of e.lancets) p.from(move(0, 0, c), () => addWindow(p, e.lancet!, T * 0.45, 0, { pane: 'lancet', turn: Math.round(c * 7 + 40) % 5, bar: d.barRoll, coarse }))
  portal(y, 0, mouth, e.lintel, l.portal * (west ? 1 : 0.62), place, true, west ? e.cy - e.R - 1.1 : 0)
  // ---- The aisles behind their own walls
  const zs = (xo + g.outer + 0.55) / 2, sw = Math.min((g.outer - xo) / 2 - 0.5, mouth * 0.72), low = Math.min(e.lintel * 0.84, g.arcadeTop * 0.36)
  for (const k of [1, -1]) {
    const near = k * xo, out = k * (g.outer + 0.55), head = g.triTop
    if (west) wall.slab(pierced(Math.min(near, out), Math.max(near, out), [flat(k * zs, sw * 0.56 + 0.02, low)], [[Math.max(near, out), head], [Math.min(near, out), head]]), 0, T, 0, 1)
    else {
      const h = Math.max(0.5, Math.min(1.7, (g.outer - xo) / 2 - 1.1)), t = planTracery(h, 3, g.arcadeTop - 2.4 - h * 1.5, 1.5, 2, 6, e.bar)
      wall.slab(walled([[near, 0], [out, 0], [out, aTop], [near, rl]], [opening(h, t.sill, t.spring, t.rise, seg, k * zs)]), 0, T, 0, 1)
      p.from(move(0, 0, k * zs), () => addWindow(p, t, T * 0.45, 0, { pane: 'side', turn: k > 0 ? 0 : 1, bar: d.barRoll, coarse }))
    }
    if (west) portalAside(y, k * zs, sw, low, place)
  }
  // Gable: a smaller rose and stepped arches in blind stone, and a cross on the peak.
  if (!coarse) {
    for (const k of [1, -1]) cut.sweep([[T * 0.6, g.wallTop, k * (xo + 0.1)], [T * 0.6, peak + 0.15, 0]], [1, 0, 0], [[-T * 0.46, 0], [-T * 0.46, 0.18], [0, 0.4], [T * 0.46, 0.18], [T * 0.46, 0]].map(([a, b]) => [a, b * k] as P2))
    const gold = p.get('wall', 'gold'); gold.box([T * 0.5 - 0.07, peak, -0.07], [T * 0.5 + 0.07, peak + 2.6, 0.07]); gold.box([T * 0.5 - 0.07, peak + 1.55, -0.7], [T * 0.5 + 0.07, peak + 1.72, 0.7])
    for (const yy of [g.triTop, g.wallTop]) cut.sweep([[T, yy, -xo], [T, yy, xo]], [0, 1, 0], [[-0.16, 0], [-0.08, 0.16], [0.08, 0.2], [0.18, 0]])
  }
  if (!coarse) {
    // The wheel stands in a great arch, with roundels in the angles, and tall blind arches fill the wall beside it.
    const q = Math.min(e.R + 0.75, xo - 0.35)
    for (let i = 0; i < 3; i++) cut.sweep(lift([[-q - i * 0.17, g.triTop + 0.5], ...archPoints(q + i * 0.17, (q + i * 0.17) * 1.02, e.cy, 24), [q + i * 0.17, g.triTop + 0.5]], T), [1, 0, 0], rollProfile(0.15 - i * 0.03, 7))
    const s = (xo - 0.2) * 0.8, up = Math.min(g.wallTop - 1.4, e.cy + e.R * 0.98), rr = Math.min(0.8, Math.hypot(s, up - e.cy) - q - 0.55)
    if (rr > 0.3) for (const k of [1, -1]) for (const [n, f] of [[4, 0.75], [0, 1]] as const) cut.sweep(lift(foil(k * s, up, rr * f, n), T), [1, 0, 0], rollProfile(0.09, 5), true)
    // Arches climb the great gable step by step.
    const base = g.wallTop + (west ? 2.9 : 2.4), slope = (peak - g.wallTop) / xo, wide = (peak - base) / slope - 0.5
    if (peak - base > 4) for (let i = -3; i <= 3; i++) { const u = (wide * 0.92) / 3.5, c = i * u, top = peak - 0.9 - (Math.abs(c) + u / 2) * slope; if (top - base > 1.3) arcade(cut, c - u / 2, c + u / 2, base, top, T, 1, 0.26) }
  }
  if (west) {
    // The kings of Juda stand in a row across the whole front, as at Reims.
    gallery(y, [[-l.towerOut + 0.7, l.towerOut - 0.7]], g.wallTop - 0.1, g.wallTop + 2.5, T, place)
    gallery(y, [[-xo + 0.2, -mouth - 0.8], [mouth + 0.8, xo - 0.2]].filter(([a, b]) => b - a > 1) as [number, number][], g.arcadeTop + 0.55, g.triTop - 0.25, T, place, false)
    for (const k of [1, -1] as const) tower(y, k, place) }
  else {
    // Stair turrets clasp the corners and rise into spirelets.
    for (const k of [1, -1]) {
      const r = 1.15, z = k * (xo + 0.35), top = g.wallTop + 3
      p.get('tower', 'dressed').lathe([[r * 1.25, 0], [r * 1.25, 1], [r, 1.4], [r, top], [r * 1.18, top + 0.2], [r * 1.18, top + 0.6], [r * 0.9, top + 0.7]], T - 0.2, z, 8)
      spike(p.get('spire', 'dressed'), T - 0.2, z, top + 0.7, top + 0.7 + g.roofRise * 0.62, r * 0.92, coarse ? 0 : d.crockets)
      const w = 0.62, o = k * (g.outer + 0.2); p.get('buttress', 'wall').box([T - 0.2, 0, o - w], [T + 1.7, aTop - 1.6, o + w]); p.get('buttress', 'dressed').frustum([T + 0.75, o], [0.95, w], aTop - 1.6, [0.35, w * 0.9], aTop + 0.6, [T + 0.15, o])
      if (!coarse) pinnacle(p.get('buttress', 'dressed'), T * 0.6, o, aTop, 5.5, 0.55, d.crockets, false)
    }
    gallery(y, [[-xo + 1.4, xo - 1.4]], g.wallTop + 0.15, g.wallTop + 2.1, T, place, false)
  }
}
const portalAside = (y: Yard, zc: number, w: number, lintel: number, place: THREE.Matrix4) => portal(y, zc, w, lintel, y.l.portal * 0.86, place, false)

function addRose({ d, p, coarse }: Yard, t: TraceryPlan, x: number, pane: string) {
  const stone = p.get('rose', 'dressed'), glass = p.get('rose', 'glass', pane), R = t.half, n = coarse ? 14 : 48
  const rim: P2[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * (R + 0.03), t.spring + Math.sin(a) * (R + 0.03)] as P2 })
  if (!coarse) {
    stone.slab(walled(rim, t.holes), x - 0.16, x + 0.16, 0.05, 1)
    if (d.barRoll > 0.05) for (const r of t.rims) for (const s of [-1, 1]) stone.sweep(lift(r.path, x + s * 0.15), [1, 0, 0], rollProfile(0.05 * d.barRoll, 5), r.closed)
  }
  const geo = new THREE.ShapeGeometry(poly(new THREE.Shape(), rim), 1), u = geo.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + R) / (2 * R), (u.getY(i) - t.sill) / (2 * R))
  glass.addGeometry(geo, (a, b) => [x, b, a], () => [-1, 0, 0])
}

/** Statues under a row of arches. */
function gallery({ d, p, coarse, niches }: Yard, spans: [number, number][], y0: number, y1: number, x: number, place: THREE.Matrix4, kings = true) {
  const count = Math.round(d.kings); if (coarse || count < 1 || y1 - y0 < 0.9) return
  const total = spans.reduce((s, [a, b]) => s + b - a, 0), cut = p.get('wall', 'dressed'), stand = 0.62
  for (const [z0, z1] of spans) {
    const n = Math.max(1, Math.round((count * (z1 - z0)) / total)), w = (z1 - z0) / n / 2, h = w - 0.06, rise = Math.min(h * 1.5, (y1 - y0) * 0.4), sp = y1 - 0.16 - rise, edge: P2[] = [[z1, sp], [z1, y1], [z0, y1], [z0, sp]]
    for (let i = 0; i < n; i++) edge.push(...archPoints(h, rise, sp, 6, z0 + w * (2 * i + 1)))
    cut.slab(poly(new THREE.Shape(), ccw(edge)), x + stand - 0.18, x + stand, 0, 1)
    cut.box([x, y1 - 0.02, z0 - 0.1], [x + stand + 0.1, y1 + 0.16, z1 + 0.1]); cut.box([x, y0 - 0.26, z0 - 0.1], [x + stand + 0.16, y0, z1 + 0.1])
    for (let i = 0; i <= n; i++) shaft(cut, 0.07, y0, sp, x + stand - 0.1, Math.min(z1 - 0.07, Math.max(z0 + 0.07, z0 + 2 * w * i)), { base: 0.12, cap: 0.2, seg: 8, leaves: 4, carving: d })
    if (kings) for (let i = 0; i < n; i++) {
      const tall = Math.min(2.4, (y1 - y0) * 0.86, w * 3.4), at = move(x + 0.27, y0, z0 + w * (2 * i + 1))
      niches.push(slot(place.clone().multiply(at), tall, 'king')); p.from(at, () => robed(p.get('figure', 'dressed'), tall, { crown: true, seed: i }))
    }
  }
}

const blindAt = (p: Pieces, t: TraceryPlan, x: number, z: number) => p.from(move(0, 0, z), () => blindTracery(p, t, x, 1, 'tower'))

/** The lights of one stage of a tower, alike on its four faces. */
function lightsOf(y0: number, y1: number, half: number, lights: number, open: boolean) {
  const w = (half * 0.62) / Math.max(1, lights), foot = y0 + (y1 - y0) * (open ? 0.1 : 0.14), rise = w * 0.86 * 1.7
  return { w, foot, rise, sp: Math.max(foot + 0.4, y1 - (y1 - y0) * 0.1 - rise - 0.4), cs: Array.from({ length: lights }, (_, i) => (i - (lights - 1) / 2) * 2 * w) }
}
const SLIM = 0.93
/** How thick the walls of a tower are, which can never fill it up. */
const skin = (d: BayDesign, l: Plan) => Math.min(m(d.towerWall), l.towerHalf * 0.6)
const bells = (l: Plan) => { const floor = l.g.wallTop + 2.7; return { floor, top: Math.max(floor + 3, l.towerTop), half: l.towerHalf * SLIM } }

/** The towers as whoever hangs the bells needs to know them, in world metres. */
export function belfryTowers(d: BayDesign, l = lay(d)): Tower[] {
  const { floor, top, half } = bells(l), o = lightsOf(floor, top, half, Math.max(1, Math.round(d.belfryLights)), true)
  return (['north', 'south'] as const).map((id, i) => ({
    id, name: i ? 'South tower' : 'North tower', x: (i ? 1 : -1) * l.towerMid, z: l.west + l.front - l.towerHalf, inside: 2 * (half - skin(d, l)), wall: skin(d, l), floor, height: top - floor, base: l.g.wallTop, top, spire: l.spire,
    density: MATERIALS[stoneOf(d, 'tower')].density, opening: { at: o.cs, width: o.w * 1.6, sill: o.foot, spring: o.sp, rise: o.rise },
  }))
}

/** One west tower, from the ground to the cross on its spire. */
function tower(y: Yard, k: 1 | -1, place: THREE.Matrix4) {
  const { d, l, p, coarse } = y, g = l.g, h = l.towerHalf, zc = k * l.towerMid, xc = l.front - h, wall = p.get('tower', 'wall'), cut = p.get('tower', 'dressed'), t = skin(d, l), seg = coarse ? 3 : 12
  // Beside the aisle its outer wall is a second skin, pierced where the aisle has its window.
  const aw = Math.max(0.4, Math.min(g.L / 2 - 0.75, (g.L / 2) * d.windowWidth * 0.86)) + 0.15, aSill = Math.min(2.6, g.arcadeTop * 0.22) - 0.15, zo = k * l.towerOut, zi = k * (g.outer + 0.5)
  const sideHole = opening(aw, aSill, g.arcadeTop - 2.6 - aw, aw * 1.4, seg, -g.L / 2)
  p.from(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => p.get('tower', 'wall').slab(walled(square(-g.L - 0.1, 0, 0, g.triTop).map(([a, b]) => [a, b] as P2), [sideHole]), Math.min(-zo, -zi), Math.max(-zo, -zi), 0, 1))
  const faces = [0, 1, 2, 3].map(i => (i * Math.PI) / 2)
  const stage = (y0: number, y1: number, half: number, lights: number, kind: 'blind' | 'open') => {
    const { w, foot, rise, sp, cs } = lightsOf(y0, y1, half, lights, kind === 'open'), hole = (c: number, s = 0) => opening(w * 0.8 - s, foot, sp, rise * (1 - s), seg, c)
    for (const a of faces) p.from(move(xc, 0, zc, a), () => {
      const b = p.get('tower', 'wall'), c = p.get('tower', 'dressed')
      b.slab(walled(square(-half, y0, half, y1), !coarse && y1 - y0 > 2 ? cs.map(q => hole(q)) : []), half - t, half, 0, 1)
      // Behind the blind arches stands a second skin, so that they are truly hollow.
      if (kind === 'blind' && !coarse) { b.slab(walled(square(-half, y0, half, y1), []), half - t - 0.5, half - t, 0, 1) }
      if (coarse) return
      for (const q of cs) {
        if (kind === 'blind') blindAt(p, planTracery(w * 0.8, foot, sp, 1.72, 2, 4, 0.12), half - t + 0.05, q)
        for (let i = 0; i < 2; i++) c.sweep(lift([[q - w * 0.8 - i * 0.16, foot], ...archPoints(w * 0.8 + i * 0.16, rise + i * 0.16, sp, 12, q), [q + w * 0.8 + i * 0.16, foot]], half), [1, 0, 0], rollProfile(0.11, 6))
        if (kind === 'open' && !y.hung) for (let v = foot + 0.4; v < sp; v += 0.62) { const o = p.get('tower', 'timber'), e: Vec3[] = [[half - 0.95, v + 0.55, q + w * 0.8], [half - 0.3, v, q + w * 0.8], [half - 0.3, v, q - w * 0.8], [half - 0.95, v + 0.55, q - w * 0.8]]; o.quad(e[0], e[1], e[2], e[3]); o.quad(e[3], e[2], e[1], e[0]) }
      }
      c.sweep([[half, y1, half], [half, y1, -half]], [0, 1, 0], [[-0.2, 0], [-0.08, 0.2], [0.1, 0.26], [0.24, 0]])
    })
    // Pairs of buttresses at every corner, thinner with every stage.
    const out = 1.75 * (half / h) ** 2 * (1 - 0.45 * ((y0 - 0) / l.towerTop)), bw = 0.72
    for (const a of faces) p.from(move(xc, 0, zc, a), () => { for (const s of [1, -1]) {
      p.get('buttress', 'wall').box([half - 0.1, y0, s * (half - bw) - bw], [half + out, y1 - 1.1, s * (half - bw) + bw], y0 > 0)
      p.get('buttress', 'dressed').frustum([half + out / 2 - 0.05, s * (half - bw)], [out / 2 + 0.1, bw + 0.04], y1 - 1.1, [out * 0.36, bw * 0.96], y1 + 0.4, [half + out * 0.3, s * (half - bw)])
      if (!coarse) {
        p.get('buttress', 'dressed').frustum([half + out, s * (half - bw)], [0.12, bw + 0.03], y1 - 1.9, [0.03, 0.03], y1 + 0.2)
        const n = Math.max(1, Math.round((y1 - y0) / 9)), each = (y1 - y0 - 2.6) / n
        for (let i = 0; i < n; i++) fronts(y0 + 0.5 + each * i, y0 + 0.3 + each * (i + 1), half + out, s * (half - bw), bw - 0.12)
        pinnacle(p.get('buttress', 'dressed'), half + out * 0.62, s * (half - bw), y1 - 0.2, 6.4, Math.min(0.5, out * 0.42), d.crockets, false)
      }
    } })
  }
  const fronts = (y0: number, y1: number, x: number, z: number, half: number) => { arcade(p.get('buttress', 'dressed'), z - half, z + half, y0, y1, x, 1, 0.16, coarse) }
  const { floor: clear, top: mid } = bells(l)
  // The lowest stage shows only its front corners and what rises over the aisle.
  for (const s of [1, -1]) { const z = zc + s * (h - 0.7), out = 2.1; p.get('buttress', 'wall').box([l.front - 0.1, 0, z - 0.72], [l.front + out, g.triTop - 1.1, z + 0.72], true); p.get('buttress', 'dressed').frustum([l.front + out / 2, z], [out / 2 + 0.1, 0.76], g.triTop - 1.1, [out * 0.4, 0.7], g.triTop + 0.4, [l.front + out * 0.36, z]); fronts(1.4, g.triTop - 1.9, l.front + out, z, 0.62); tabernacle(y, l.front + out * 0.62, z, g.triTop - 0.3, 0.62, place) }
  for (const s of [1, -1]) { const x = xc + s * (h - 0.72), w = 1.9; p.get('buttress', 'wall').box([x - 0.72, 0, Math.min(zo, zo + k * w)], [x + 0.72, g.triTop - 1.1, Math.max(zo, zo + k * w)], true); p.get('buttress', 'dressed').frustum([x, zo + (k * w) / 2], [0.76, w / 2 + 0.1], g.triTop - 1.1, [0.7, w * 0.4], g.triTop + 0.4, [x, zo + k * w * 0.36]); tabernacle(y, x, zo + k * w * 0.62, g.triTop - 0.3, 0.62, place) }
  stage(g.triTop, clear, h, Math.max(1, Math.round(d.belfryLights)), 'blind')
  stage(clear, mid, h * SLIM, Math.max(1, Math.round(d.belfryLights)), 'open')
  gallery(y, [[zc - h + 1.6, zc + h - 1.6]], g.arcadeTop + 0.55, g.triTop - 0.25, l.front, place, false)
  // A bell the height of a man, for the ear to know where the sound comes from.
  if (!coarse && !y.hung) { const r = 1.05, by = clear + (mid - clear) * 0.45; p.get('fitting', 'gold').lathe([[r, by], [r * 0.93, by + 0.16], [r * 0.7, by + 0.6], [r * 0.58, by + 1.1], [r * 0.5, by + 1.45], [r * 0.2, by + 1.62], [0, by + 1.64]], xc, zc, 24); p.get('fitting', 'timber').box([xc - h * 0.8, by + 1.6, zc - 0.16], [xc + h * 0.8, by + 1.95, zc + 0.16]) }
  const top = mid, r = h * SLIM
  cut.box([xc - r, top - 0.3, zc - r], [xc + r, top, zc + r])
  if (l.spire > 2) {
    const drum = Math.min(5, l.spire * 0.12), R = r * 0.9
    cut.lathe([[R, top], [R, top + drum], [R * 1.05, top + drum + 0.2], [R * 1.05, top + drum + 0.5], [R * 0.97, top + drum + 0.6]], xc, zc, 8)
    spike(p.get('spire', 'dressed'), xc, zc, top + drum + 0.6, top + l.spire, R * 0.97, coarse ? 0 : d.crockets)
    for (const a of [0, 1, 2, 3]) {
      const x = xc + (a & 1 ? 1 : -1) * r * 0.82, z = zc + (a & 2 ? 1 : -1) * r * 0.82
      pinnacle(cut, x, z, top, Math.max(5, l.spire * 0.3), r * 0.17, d.crockets, coarse)
    }
    // Dormers on the four broad faces.
    if (!coarse) for (const a of faces) p.from(move(xc, 0, zc, a), () => {
      const c = p.get('spire', 'dressed'), y0 = top + drum + 0.6, hh = Math.max(3, l.spire * 0.16), w = R * 0.26, x1 = R * 0.96
      c.slab(walled([[-w, y0], [w, y0], [w, y0 + hh * 0.55], [0, y0 + hh], [-w, y0 + hh * 0.55]], [opening(w * 0.55, y0 + 0.3, y0 + hh * 0.4, w * 0.9, 6)]), x1 - 0.4, x1, 0, 1)
      for (const s of [1, -1]) { const q: Vec3[] = [[x1 - 0.1, y0 + hh * 0.55, s * w], [x1 - 0.1, y0 + hh, 0], [x1 * 0.62, y0 + hh, 0], [x1 * 0.62, y0 + hh * 0.55, s * w]]; if (s > 0) c.quad(q[0], q[1], q[2], q[3]); else c.quad(q[3], q[2], q[1], q[0]); if (s > 0) c.quad([x1 * 0.62, y0, w], [x1, y0, w], [x1, y0 + hh * 0.55, w], [x1 * 0.62, y0 + hh * 0.55, w]); else c.quad([x1, y0, -w], [x1 * 0.62, y0, -w], [x1 * 0.62, y0 + hh * 0.55, -w], [x1, y0 + hh * 0.55, -w]) }
    })
    const gold = p.get('spire', 'gold'), yy = top + l.spire; gold.lathe([[0, yy], [0.32, yy + 0.3], [0, yy + 0.62]], xc, zc, 12); gold.box([xc - 0.06, yy + 0.5, zc - 0.06], [xc + 0.06, yy + 3.2, zc + 0.06]); gold.box([xc - 0.06, yy + 2, zc - 0.75], [xc + 0.06, yy + 2.14, zc + 0.75])
  } else {
    for (const a of faces) p.from(move(xc, 0, zc, a), () => { const c = p.get('tower', 'dressed'); c.box([r - 0.35, top, -r], [r, top + 1.3, r]) })
    for (const a of [0, 1, 2, 3]) pinnacle(cut, xc + (a & 1 ? 1 : -1) * (r - 0.4), zc + (a & 2 ? 1 : -1) * (r - 0.4), top, 6, 0.6, d.crockets, coarse)
  }
}
