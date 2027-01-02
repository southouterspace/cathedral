import * as THREE from 'three'
import type { StatueFinish } from '../model/finishes'
import { archY, m, type BayDesign } from '../model/params'
import type { Tower } from '../belfry/design'
import { buttressHalf, clearOf as clearThrough, crownOf, G, openingsOf, stageAt, type Crown, type Opening } from '../belfry/stage'
import type { Fit } from '../chapels/design'
import { lay, type Plan } from '../model/plan'
import { rockAt, secondAt } from '../masonry/quarries'
import { cutSlab, hollow, mass, pierce } from '../heights/cut'
import { drumOf, HALF, towerLevels, towerStair, transeptStair, ways, type TowerStair } from '../heights/plan'
import { buildStair, type Hands } from '../heights/turret'
import { buildFlight, HEAD } from '../heights/vice'
import { crownTower, dressOpenings, gargoyle, holesOf, railing } from './bellstage'
import { robed } from './figures'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import { addWindow, blindTracery, lift, shaft, type Pieces } from './pieces'
import { planDrawn } from '../tracery/plan'
import { archPoints, ccw, foil, opening, planRose, planTracery, poly, rollProfile, type TraceryPlan } from './shapes'

/** A place made for a statue: where it stands, which way it faces, how tall it may be, and who belongs there. */
export interface Niche { x: number; y: number; z: number; turn: number; height: number; role: 'jamb' | 'trumeau' | 'king' | 'mary' | 'john' | 'altar' | 'angel' | 'majesty' | 'saint' | 'great' | 'relief' | 'bust' | 'corpus'; at?: string; /** What it is made of unless someone chooses, where that is not what stands elsewhere. */ finish?: StatueFinish; /** Who stands here unless someone else is chosen, what the place is called, and its width and depth: only for the great statues. */ usual?: string; where?: string; room?: [number, number]; /** Which wall of a chapel it stands on. */ wall?: 'south' | 'north' | 'east' | 'west' }
export interface Yard { d: BayDesign; l: Plan; p: Pieces; coarse: boolean; niches: Niche[]; /** The belfry brings its own bells and louvres. */ hung?: boolean; /** What this chapel holds. */ fit?: Fit; /** Bays by which it reaches out beyond the others. */ bays?: number }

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
  const bar = 0.08 + 0.1 * d.tracery, rose = planDrawn(cy, R, kind === 'west' ? d.roseWest : d.roseArms) ?? planRose(cy, R, d.rosePetals, Math.round(d.roseRings), bar)
  // A row of lancets fills the wall between the door and the rose.
  const west = kind === 'west', lintel = Math.min(g.arcadeTop * 0.42, 6.2) * (west ? 1 : 0.8), mouth = west ? Math.min(g.a + g.tw / 2 - 0.75, g.a * 0.78) : g.a * 0.52
  // The porch of an arm keeps below its lancets, or they would look out on its back.
  const foot = west ? g.triTop : lintel + mouth * 1.32 + 1.5 + mouth * 0.3 * d.portalGable, room = cy - R - 0.7 - foot, n = kind === 'west' ? 0 : room > 2 ? 5 : 0
  const w = (half * 0.92) / Math.max(1, n), lancet = n ? planTracery(w - 0.28, foot, foot + room - (w - 0.28) * 1.4, 1.4, 1, 4, 0.14) : null
  return { rose, lancet, lancets: Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 2 * w), lintel, mouth, R, cy, bar }
}

/** The window at the end of a transept aisle: its middle and half its width. A stair in the corner pushes it outwards. */
export function sideOf(d: BayDesign, l: Plan) {
  const g = l.g, xo = g.a + g.tw / 2, t = d.heights ? transeptStair(d, l, ways(d, l), 1) : null
  if (t) { const from = t.vice.z + t.r + 0.25, to = g.outer - 0.35; return { c: (from + to) / 2, h: Math.max(0.5, Math.min(1.7, (to - from) / 2 - 0.35)) } }
  return { c: (xo + g.outer + 0.55) / 2, h: Math.max(0.5, Math.min(1.7, (g.outer - xo) / 2 - 1.1)) }
}
/** The stone a stair is laid with. Its inner faces are a part of their own, because no daylight reaches them but through its slits. */
const hands = (p: Pieces): Hands => ({ inside: p.get('stair', 'wall'), steps: p.get('stair', 'dressed'), face: p.get('tower', 'wall'), trim: p.get('tower', 'dressed') })

/** The end wall of an arm, seen from outside, built facing +x with its inner face at x = 0. */
export function front(y: Yard, kind: 'west' | 'transept', place: THREE.Matrix4) {
  const { d, l, p, coarse } = y, g = l.g, west = kind === 'west', T = l.front, e = ends(d, l, kind), xo = g.a + g.tw / 2, seg = coarse ? 3 : 18
  const wall = p.get('wall', 'wall'), cut = p.get('wall', 'dressed'), mouth = e.mouth, door = mouth * 0.56 + 0.02, aTop = g.arcadeTop + 0.6, rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55)
  const round = (R: number): P2[] => Array.from({ length: coarse ? 14 : 48 }, (_, i) => { const a = (i / (coarse ? 14 : 48)) * Math.PI * 2; return [Math.cos(a) * R, e.cy + Math.sin(a) * R] as P2 })
  const peak = g.wallTop + g.roofRise + 0.9, open = e.lancet ? e.lancets.map(c => opening(e.lancet!.half, e.lancet!.sill, e.lancet!.spring, e.lancet!.rise, coarse ? 3 : 10, c)) : []
  const hw = d.heights ? ways(d, l) : null, stair = (k: 1 | -1) => (hw && !west ? transeptStair(d, l, hw, k) : null), stairs = [1, -1].flatMap(k => stair(k as 1 | -1) ?? []), pitch = (peak - g.wallTop) / xo, block = 2.75
  if (stairs.length && !coarse) {
    // The shoulders of the gable are raised, so that a passage may run through them from the stair to the roof.
    const over: P2[] = [[xo, g.wallTop + block], [xo - block / pitch, g.wallTop + block], [0, peak], [-xo + block / pitch, g.wallTop + block], [-xo, g.wallTop + block]]
    const mouths = stairs.flatMap(t => t.rooms.filter(q => q.x0 === 0 && q.y0 > 0).map(q => square(q.z0, q.y0, q.z1, q.y1)))
    cutSlab(wall, [[-xo, 0], [xo, 0], ...over], { through: [square(-door, 0.001, door, e.lintel), round(e.R), ...open], inner: mouths }, 0, T, (p, q) => p[0] !== q[0] || Math.abs(p[0]) !== xo)
    for (const k of [1, -1] as const) pierce(wall, k * xo, k, 0, T, 0, g.wallTop + block, stairs.find(t => t.k === k)?.rooms ?? [])
    // Steps lead from the head of the stair to the boards of the roof.
    if (hw!.attic) for (const t of stairs) for (const q of t.rooms) if (q.x0 === 0 && q.y1 > hw!.attic.y + 2 && q.y0 < hw!.attic.y - 0.1) buildFlight(p.get('stair', 'dressed'), { from: [0.95, q.y0, (q.z0 + q.z1) / 2], to: [0, hw!.attic.y, (q.z0 + q.z1) / 2], width: q.z1 - q.z0, aim: 0.18 })
    for (const k of [1, -1]) cut.box([-0.08, g.wallTop + block, Math.min(k * (xo - block / pitch + 0.3), k * (xo + 0.08))], [T + 0.12, g.wallTop + block + 0.22, Math.max(k * (xo - block / pitch + 0.3), k * (xo + 0.08))])
  } else wall.slab(pierced(-xo, xo, [flat(0, door, e.lintel)], [[xo, g.wallTop], [0, peak], [-xo, g.wallTop]], [round(e.R), ...open]), 0, T, 0, 1)
  addRose(y, e.rose, T * 0.45, west ? 'rose' : 'rose2')
  // Splayed rings frame the wheel, inside and out.
  if (!coarse) for (const [x, s] of [[0, -1], [T, 1]]) for (let i = 0; i < 3; i++) cut.sweep(round(e.R + 0.1 + i * 0.2).map(([a, b]) => [x + s * (0.02 - i * 0.02), b, a] as Vec3), [1, 0, 0], rollProfile(0.11, 6), true)
  if (e.lancet) for (const c of e.lancets) p.from(move(0, 0, c), () => addWindow(p, e.lancet!, T * 0.45, 0, { pane: 'lancet', turn: Math.round(c * 7 + 40) % 5, bar: d.barRoll, coarse }))
  portal(y, 0, mouth, e.lintel, l.portal * (west ? 1 : 0.62), place, true, west ? e.cy - e.R - 1.1 : 0)
  // ---- The aisles behind their own walls
  const towers = [1, -1].map(k => (hw && west ? towerStair(d, l, hw, k as 1 | -1) : null)), fit = towers[0] ? towers[0].vice.z * (towers[0].k) - towers[0].R - 0.05 : g.outer + 0.55
  const zs = (xo + fit) / 2, sw = Math.min((fit - xo) / 2 - (towers[0] ? 0.6 : 0.775), mouth * 0.72), low = Math.min(e.lintel * 0.84, g.arcadeTop * 0.36)
  for (const k of [1, -1]) {
    const near = k * xo, out = k * (g.outer + 0.55), head = g.triTop, own = west ? towers[k > 0 ? 0 : 1] : stair(k as 1 | -1)
    if (own && !coarse) {
      // The wall is laid in two skins: the outer one stops short of the well, whose own turret closes it.
      const v = own.vice, x = v.x - own.r - 0.02, far = Math.abs(v.z), zz = [k * (far + own.r + 0.02), k * (far - own.r - 0.02)], span = (a: number, b: number, holes: P2[][], inner: P2[][], x0: number, x1: number, top: (z: number) => number) => cutSlab(wall, [[a, 0], [b, 0], [b, top(b)], [a, top(a)]], { through: holes, inner, only: x0 ? 'outer' : 'inner' }, x0, x1, (p, q) => p[1] > 0.01 || q[1] > 0.01)
      const mouths = own.rooms.filter(q => q.x0 === 0 && q.y0 === 0).map(q => square(west ? Math.max(q.z0, -g.outer + g.outerWall / 2) : q.z0, 0.001, west ? Math.min(q.z1, g.outer - g.outerWall / 2) : q.z1, q.y1))
      if (west) { const doorway = [square(k * zs - sw * 0.56 - 0.02, 0.001, k * zs + sw * 0.56 + 0.02, low)]; span(near, out, doorway, mouths, 0, x, () => head); span(near, zz[1], doorway, [], x, T, () => head) }
      else {
        const { c, h } = sideOf(d, l), t = planTracery(h, 3, g.arcadeTop - 2.4 - h * 1.5, 1.5, 2, 6, e.bar), hole = [opening(h, t.sill, t.spring, t.rise, seg, k * c)], top = (z: number) => rl + ((aTop - rl) * (Math.abs(z) - xo)) / (g.outer + 0.55 - xo)
        span(near, out, hole, mouths, 0, x, top); span(zz[0], out, hole, [], x, T, top)
        p.from(move(0, 0, k * c), () => addWindow(p, t, T * 0.45, 0, { pane: 'side', turn: k > 0 ? 0 : 1, bar: d.barRoll, coarse }))
      }
    } else if (west) wall.slab(pierced(Math.min(near, out), Math.max(near, out), [flat(k * zs, sw * 0.56 + 0.02, low)], [[Math.max(near, out), head], [Math.min(near, out), head]]), 0, T, 0, 1)
    else {
      const { c, h } = sideOf(d, l), t = planTracery(h, 3, g.arcadeTop - 2.4 - h * 1.5, 1.5, 2, 6, e.bar)
      wall.slab(walled([[near, 0], [out, 0], [out, aTop], [near, rl]], [opening(h, t.sill, t.spring, t.rise, seg, k * c)]), 0, T, 0, 1)
      p.from(move(0, 0, k * c), () => addWindow(p, t, T * 0.45, 0, { pane: 'side', turn: k > 0 ? 0 : 1, bar: d.barRoll, coarse }))
    }
    if (west) portalAside(y, k * zs, sw, low, place)
  }
  // Gable: a smaller rose and stepped arches in blind stone, and a cross on the peak.
  if (!coarse) {
    for (const k of [1, -1]) cut.sweep([stairs.length ? [T * 0.6, g.wallTop + block, k * (xo - block / pitch + 0.1)] : [T * 0.6, g.wallTop, k * (xo + 0.1)], [T * 0.6, peak + 0.15, 0]], [1, 0, 0], [[-T * 0.46, 0], [-T * 0.46, 0.18], [0, 0.4], [T * 0.46, 0.18], [T * 0.46, 0]].map(([a, b]) => [a, b * k] as P2))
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
    const row = towers[0] ? Math.abs(towers[0].vice.z) - towers[0].R - 0.1 : l.towerOut - 0.7; gallery(y, [[-row, row]], g.wallTop - 0.1, g.wallTop + 2.5, T, place)
    gallery(y, [[-xo + 0.2, -mouth - 0.8], [mouth + 0.8, xo - 0.2]].filter(([a, b]) => b - a > 1) as [number, number][], g.arcadeTop + 0.55, g.triTop - 0.25, T, place, false)
    for (const k of [1, -1] as const) tower(y, k, place, towers[k > 0 ? 0 : 1]) }
  else {
    // Stair turrets clasp the corners and rise into spirelets.
    for (const k of [1, -1] as const) {
      const own = stair(k)
      if (own) {
        const v = own.vice, landing = own.rooms.find(q => hw!.ledge && q.y0 === hw!.ledge.y)
        if (coarse) p.get('tower', 'dressed').lathe([[own.R, 0], [own.R, own.top + 0.4]], v.x, v.z, 8)
        else {
          buildStair(hands(p), own, [0, (k * Math.PI) / 4], rl, [g.triTop - 0.6, g.wallTop], landing ? [{ to: Math.PI, off: 0, half: HALF, y0: landing.y0, y1: landing.y1 }] : [])
          if (landing) ledgeEnd(p, xo, v.x - own.R, landing.y0, rl, k, Math.abs(v.z))
        }
        spike(p.get('spire', 'dressed'), v.x, v.z, own.top + 0.35, own.top + 0.35 + g.roofRise * 0.62, own.R * 0.95, coarse ? 0 : d.crockets)
      }
      const r = 1.15, z = k * (xo + 0.35), top = g.wallTop + 3
      if (!own) {
      p.get('tower', secondAt(d, 'tower') ? 'wall' : 'dressed').lathe([[r * 1.25, 0], [r * 1.25, 1], [r, 1.4], [r, top], [r * 1.18, top + 0.2], [r * 1.18, top + 0.6], [r * 0.9, top + 0.7]], T - 0.2, z, 8)
      spike(p.get('spire', 'dressed'), T - 0.2, z, top + 0.7, top + 0.7 + g.roofRise * 0.62, r * 0.92, coarse ? 0 : d.crockets)
      }
      const w = 0.62, o = k * (g.outer + 0.2); p.get('buttress', 'wall').box([T - 0.2, 0, o - w], [T + 1.7, aTop - 1.6, o + w]); p.get('buttress', 'dressed').frustum([T + 0.75, o], [0.95, w], aTop - 1.6, [0.35, w * 0.9], aTop + 0.6, [T + 0.15, o])
      if (!coarse) pinnacle(p.get('buttress', 'dressed'), T * 0.6, o, aTop, 5.5, 0.55, d.crockets, false)
    }
    gallery(y, [[-xo + 1.4, xo - 1.4]], g.wallTop + 0.15, g.wallTop + 2.1, T, place, false)
  }
}
/** The landing where the walk below the high windows comes to its stair, over the head of the aisle roof. */
function ledgeEnd(p: Pieces, xo: number, x1: number, y: number, foot: number, k: number, zc: number) {
  const z1 = zc + HALF + 0.05, b = p.get('wall', 'dressed'), s = (a: number, c: number): [number, number] => [Math.min(k * a, k * c), Math.max(k * a, k * c)], [a0, a1] = s(xo, z1 + 0.2), [r0, r1] = s(z1, z1 + 0.2), [w0, w1] = s(xo + 0.95, z1 + 0.2)
  b.box([-0.02, foot - 1.2, a0], [x1 + 0.1, y, a1]); b.box([0, y, r0], [x1 + 0.1, y + 1.05, r1]); b.box([0, y, w0], [0.2, y + 1.05, w1])
}
const portalAside = (y: Yard, zc: number, w: number, lintel: number, place: THREE.Matrix4) => portal(y, zc, w, lintel, y.l.portal * 0.86, place, false)

/** Turns the cut of a bar half round about its end, on the side away from the bar. */
function butt(m: MeshBuilder, [z, y]: P2, [z1, y1]: P2, cut: P2[], x: number) {
  const half = cut.slice(0, (cut.length + 1) >> 1), from = Math.atan2(y - y1, z - z1) - Math.PI / 2, face = Math.sign(cut[cut.length >> 1][0]), n = 8
  for (let k = 1; k < half.length; k++) {
    const [xa, wa] = half[k - 1], [xb, wb] = half[k], ra = Math.abs(wa), rb = Math.abs(wb); if (Math.hypot(xa - xb, ra - rb) < 1e-6) continue
    m.surface(n, 1, (u, v) => { const a = from + u * Math.PI, r = ra + (rb - ra) * v; return [x + xa + (xb - xa) * v, y + Math.sin(a) * r, z + Math.cos(a) * r] }, (u, v) => [u * Math.PI * Math.max(ra, rb), v * Math.hypot(xa - xb, ra - rb)], face > 0)
  }
}
function addRose({ d, p, coarse }: Yard, t: TraceryPlan, x: number, pane: string) {
  const stone = p.get('rose', 'dressed'), glass = p.get('rose', 'glass', pane), R = t.half, n = coarse ? 14 : 48
  const rim: P2[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * (R + 0.03), t.spring + Math.sin(a) * (R + 0.03)] as P2 })
  if (!coarse) {
    const thick = t.core ?? 0.16; stone.slab(walled(rim, t.holes), x - thick, x + thick, t.core ? 0.012 : 0.05, 1)
    for (const r of t.rims) for (const cut of r.cut ?? []) {
      stone.sweep(lift(r.path, x), [1, 0, 0], cut, r.closed)
      // An open bar is rounded off where it ends, so that it meets others at any angle and height.
      if (!r.closed) for (const [a, b] of [[r.path[0], r.path[1]], [r.path.at(-1)!, r.path.at(-2)!]]) butt(stone, a, b, cut, x)
    }
    if (!t.core && d.barRoll > 0.05) for (const r of t.rims) for (const s of [-1, 1]) stone.sweep(lift(r.path, x + s * 0.15), [1, 0, 0], rollProfile((r.light ? 0.035 : 0.05) * d.barRoll, 5), r.closed)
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

/** The lights of one stage of a tower, alike on its four faces. `clear` keeps them between the doors in its walls. */
function lightsOf(y0: number, y1: number, half: number, lights: number, open: boolean, clear: [number, number] = [-Infinity, Infinity]) {
  const w = (half * 0.62) / Math.max(1, lights), foot = Math.max(clear[0], y0 + (y1 - y0) * (open ? 0.1 : 0.14)), rise = w * 0.86 * 1.7
  return { w, foot, rise, sp: Math.max(foot + 0.4, Math.min(clear[1] - rise, y1 - (y1 - y0) * 0.1 - rise - 0.4)), cs: Array.from({ length: lights }, (_, i) => (i - (lights - 1) / 2) * 2 * w) }
}
const SLIM = 0.93
/** Windows draw together where a stair takes a corner of the tower. */
const fitOf = (d: BayDesign, l: Plan, half: number) => { const t = d.heights ? towerStair(d, l, ways(d, l), 1) : null; return t ? Math.min(1, (t.trim - 0.15) / (half * 0.62)) : 1 }
/** How thick the walls of a tower are, which can never fill it up. */
const skin = (d: BayDesign, l: Plan) => Math.min(m(d.towerWall), l.towerHalf * 0.6)
const bells = (l: Plan) => { const floor = l.g.wallTop + 2.7; return { floor, top: Math.max(floor + 3, l.towerTop), half: l.towerHalf * SLIM } }

type Side = 'north' | 'south'
/** The openings and the top of one tower, as its stage has them. */
function rowsOf(d: BayDesign, l: Plan, id: Side) { const { floor, top, half } = bells(l), t = d.heights ? towerStair(d, l, ways(d, l), 1) : null; return openingsOf(stageAt(d.stage!, id), d.belfryLights, floor, top, half, t ? t.trim : Infinity) }
function crownFor(d: BayDesign, l: Plan, id: Side) {
  const s = stageAt(d.stage!, id), { half } = bells(l), t = d.heights ? towerStair(d, l, ways(d, l), 1) : null, roof = s.top === 'pyramid' || s.top === 'saddle'
  // A walk must stay open round the foot, and the stair needs room to come out.
  return crownOf(s, l.spire, half, t ? (roof ? Math.min(drumOf(half), t.trim - 0.6) : drumOf(half) - 0.2) : roof ? half - 0.5 : half * 0.84, rockAt(d, 'tower').density)
}

/** The towers as whoever hangs the bells needs to know them, in world metres. */
export function belfryTowers(d: BayDesign, l = lay(d)): Tower[] {
  const { floor, top, half } = bells(l), o = lightsOf(floor, top, half * fitOf(d, l, half), Math.max(1, Math.round(d.belfryLights)), true), density = rockAt(d, 'tower').density
  const plain: Opening = { at: o.cs, width: o.w * 1.6, sill: o.foot, spring: o.sp, rise: o.rise }, wide = 2 * half * 0.86
  const old: Crown = l.spire > 2 ? { kind: 'stone', drum: 0, spire: l.spire, wide, weight: 0.83 * 4 * (wide / 2) * 0.46 * l.spire * density * G, middle: l.spire / 3, sail: 1, shell: 0.46 } : { kind: 'flat', drum: 0, spire: 0, wide: 0, weight: 0, middle: 0, sail: 0, shell: 0 }
  const own = (id: 'north' | 'south') => { if (!d.stage) return { spire: l.spire, openings: [plain], clear: 1, crown: old }; const s = stageAt(d.stage, id), openings = rowsOf(d, l, id), crown = crownFor(d, l, id); return { spire: crown.drum + crown.spire, openings, clear: clearThrough(s, openings[0]), crown } }
  return (['north', 'south'] as const).map((id, i) => ({
    id, name: i ? 'South tower' : 'North tower', x: (i ? 1 : -1) * l.towerMid, z: l.west + l.front - l.towerHalf, inside: 2 * (half - skin(d, l)), wall: skin(d, l), floor, height: top - floor, base: l.g.wallTop, top, density, ...own(id),
  }))
}

/** One west tower, from the ground to the cross on its spire. */
function tower(y: Yard, k: 1 | -1, place: THREE.Matrix4, own: TowerStair | null) {
  // Asked for first, because the order of the sets is the order of the stones in the mesh.
  y.p.get('tower', 'wall')
  const { d, l, p, coarse } = y, g = l.g, h = l.towerHalf, zc = k * l.towerMid, xc = l.front - h, cut = p.get('tower', 'dressed'), t = skin(d, l), seg = coarse ? 3 : 12
  // Beside the aisle its outer wall is a second skin, pierced where the aisle has its window.
  const aw = Math.max(0.4, Math.min(g.L / 2 - 0.75, (g.L / 2) * d.windowWidth * 0.86)) + 0.15, aSill = Math.min(2.6, g.arcadeTop * 0.22) - 0.15, zo = k * l.towerOut, zi = k * (g.outer + 0.5)
  const sideHole = opening(aw, aSill, g.arcadeTop - 2.6 - aw, aw * 1.4, seg, -g.L / 2)
  p.from(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => p.get('tower', 'wall').slab(walled(square(-g.L - 0.1, 0, 0, g.triTop).map(([a, b]) => [a, b] as P2), [sideHole]), Math.min(-zo, -zi), Math.max(-zo, -zi), 0, 1))
  const faces = [0, 1, 2, 3].map(i => (i * Math.PI) / 2)
  // The stair stands in the outer corner: walls, mouldings and buttresses stop short of its well, and its own turret closes the corner.
  const v = towerLevels(d, l), side = k > 0 ? 3 : 1, cornerOf = (i: number) => (!own ? 0 : i === 0 ? k : i === side ? -k : 0), clearOf = own ? own.off + own.r + 0.06 : 0, rooms = own?.rooms ?? []
  const id: Side = k > 0 ? 'north' : 'south', s = d.stage ? stageAt(d.stage, id) : null, rows = s ? rowsOf(d, l, id) : []
  const stage = (y0: number, y1: number, half: number, lights: number, kind: 'blind' | 'open') => {
    /** Doors of the rooms in the wall that faces way `i`, as holes in its inner skin, whose inner face stands at x. */
    const doors = (i: number, x: number): P2[][] => {
      if (coarse || !own) return []
      const out = i === 0 ? rooms.filter(q => q.y0 >= y0 && q.y0 < y1 - 0.5 && Math.abs(q.x0 - (xc + x)) < 0.01).map(q => square(q.z0 - zc, q.y0, q.z1 - zc, q.y1)) : i === side ? rooms.filter(q => q.y0 >= y0 && q.y0 < y1 - 0.5 && q.x1 < own.vice.x - own.r && Math.abs(Math.min(Math.abs(q.z0), Math.abs(q.z1)) - (l.towerMid + x)) < 0.01).map(q => square(-k * (q.x0 - xc), q.y0, -k * (q.x1 - xc), q.y1)) : []
      if (own.link && kind === 'blind' && i === 4 - side) out.push(square(-HALF - 0.03, own.link.y0 - 0.03, HALF + 0.03, own.link.y1 + 0.03))
      return out
    }
    const { w, foot, rise, sp, cs } = lightsOf(y0, y1, half * fitOf(d, l, half), lights, kind === 'open', own && kind === 'blind' ? [v.room + HEAD + 0.15, v.loft - 0.15] : undefined), hole = (c: number, s = 0) => opening(w * 0.8 - s, foot, sp, rise * (1 - s), seg, c)
    faces.forEach((a, i) => p.from(move(xc, 0, zc, a), () => {
      const b = p.get('tower', 'wall'), c = p.get('tower', 'dressed'), corner = coarse ? 0 : cornerOf(i), z0 = corner < 0 ? -own!.trim : -half, z1 = corner > 0 ? own!.trim : half, edge = (p: P2, q: P2) => !corner || p[0] !== q[0] || p[0] !== corner * own!.trim, made = s && kind === 'open', lit = coarse || y1 - y0 <= 2 ? [] : made ? holesOf(rows, seg) : cs.map(q => hole(q))
      if (own && !coarse) {
        const link = own.link && kind === 'blind' && i === 4 - side ? [square(-HALF - 0.03, own.link.y0 - 0.03, HALF + 0.03, own.link.y1 + 0.03)] : []
        cutSlab(b, square(z0, y0, z1, y1), { through: [...lit, ...link], inner: link.length ? [] : doors(i, kind === 'open' ? half - t : half - t - 0.5) }, half - t, half, edge)
        if (kind === 'blind') { const q = doors(i, half - t - 0.5); cutSlab(b, square(z0, y0, z1, y1), { through: q }, half - t - 0.5, half - t, edge) }
      } else {
        b.slab(walled(square(-half, y0, half, y1), lit), half - t, half, 0, 1)
        // Behind the blind arches stands a second skin, so that they are truly hollow.
        if (kind === 'blind' && !coarse) { b.slab(walled(square(-half, y0, half, y1), []), half - t - 0.5, half - t, 0, 1) }
      }
      if (coarse) return
      if (made) dressOpenings(p, s, rows, half, t, y0, y1, d, d.crockets)
      else for (const q of cs) {
        if (kind === 'blind') blindAt(p, planTracery(w * 0.8, foot, sp, 1.72, 2, 4, 0.12), half - t + 0.05, q)
        for (let i = 0; i < 2; i++) c.sweep(lift([[q - w * 0.8 - i * 0.16, foot], ...archPoints(w * 0.8 + i * 0.16, rise + i * 0.16, sp, 12, q), [q + w * 0.8 + i * 0.16, foot]], half), [1, 0, 0], rollProfile(0.11, 6))
        if (kind === 'open' && !y.hung) for (let v = foot + 0.4; v < sp; v += 0.62) { const o = p.get('tower', 'timber'), e: Vec3[] = [[half - 0.95, v + 0.55, q + w * 0.8], [half - 0.3, v, q + w * 0.8], [half - 0.3, v, q - w * 0.8], [half - 0.95, v + 0.55, q - w * 0.8]]; o.quad(e[0], e[1], e[2], e[3]); o.quad(e[3], e[2], e[1], e[0]) }
      }
      c.sweep([[half, y1, z1], [half, y1, z0]], [0, 1, 0], [[-0.2, 0], [-0.08, 0.2], [0.1, 0.26], [0.24, 0]])
    }))
    // Pairs of buttresses at every corner, thinner with every stage.
    const out = 1.75 * (half / h) ** 2 * (1 - 0.45 * ((y0 - 0) / l.towerTop)) * (s && kind === 'open' ? s.buttress : 1), bw = s && kind === 'open' ? buttressHalf(s) : 0.72
    if (out < 0.1) return
    const head = !s || kind === 'blind' ? 1 : s.corners === 'pinnacles' ? s.cornerTall : 0
    faces.forEach((a, i) => p.from(move(xc, 0, zc, a), () => { for (const s of [1, -1]) {
      const from = !coarse && cornerOf(i) === s ? Math.max(half - 0.1, clearOf) : half - 0.1, mid = (from + half + out) / 2; if (from > half + out - 0.2) continue
      p.get('buttress', 'wall').box([from, y0, s * (half - bw) - bw], [half + out, y1 - 1.1, s * (half - bw) + bw], y0 > 0)
      p.get('buttress', 'dressed').frustum(from > half ? [mid + 0.025, s * (half - bw)] : [half + out / 2 - 0.05, s * (half - bw)], from > half ? [(half + out - from) / 2 + 0.025, bw + 0.04] : [out / 2 + 0.1, bw + 0.04], y1 - 1.1, from > half ? [(half + out - from) * 0.36, bw * 0.96] : [out * 0.36, bw * 0.96], y1 + 0.4, from > half ? [from + (half + out - from) * 0.4, s * (half - bw)] : [half + out * 0.3, s * (half - bw)])
      if (!coarse) {
        p.get('buttress', 'dressed').frustum([half + out, s * (half - bw)], [0.12, bw + 0.03], y1 - 1.9, [0.03, 0.03], y1 + 0.2)
        const n = Math.max(1, Math.round((y1 - y0) / 9)), each = (y1 - y0 - 2.6) / n
        for (let i = 0; i < n; i++) fronts(y0 + 0.5 + each * i, y0 + 0.3 + each * (i + 1), half + out, s * (half - bw), bw - 0.12)
        if (head) pinnacle(p.get('buttress', 'dressed'), half + out * 0.62, s * (half - bw), y1 - 0.2, 6.4 * head, Math.min(0.5, out * 0.42), d.crockets, false)
      }
    } }))
  }
  const fronts = (y0: number, y1: number, x: number, z: number, half: number) => { arcade(p.get('buttress', 'dressed'), z - half, z + half, y0, y1, x, 1, 0.16, coarse) }
  const { floor: clear, top: mid } = bells(l)
  // The lowest stage shows only its front corners and what rises over the aisle.
  for (const s of [1, -1]) { const z = zc + s * (h - 0.7), out = 2.1, from = own && !coarse && s === k ? xc + clearOf : l.front - 0.1, mid = (from + l.front + out) / 2, deep = (l.front + out - from) / 2; p.get('buttress', 'wall').box([from, 0, z - 0.72], [l.front + out, g.triTop - 1.1, z + 0.72], true); p.get('buttress', 'dressed').frustum([mid + 0.05, z], [deep + 0.05, 0.76], g.triTop - 1.1, [deep * 0.8, 0.7], g.triTop + 0.4, [mid - deep * 0.18, z]); fronts(1.4, g.triTop - 1.9, l.front + out, z, 0.62); tabernacle(y, l.front + out * 0.62, z, g.triTop - 0.3, 0.62, place) }
  for (const s of [1, -1]) { const x = xc + s * (h - 0.72), w = 1.9, from = own && !coarse && s === 1 ? zc + k * clearOf : zo, mid = (from + zo + k * w) / 2, deep = Math.abs(zo + k * w - from) / 2; p.get('buttress', 'wall').box([x - 0.72, 0, Math.min(from, zo + k * w)], [x + 0.72, g.triTop - 1.1, Math.max(from, zo + k * w)], true); p.get('buttress', 'dressed').frustum([x, mid + k * 0.05], [0.76, deep + 0.05], g.triTop - 1.1, [0.7, deep * 0.8], g.triTop + 0.4, [x, mid - k * deep * 0.18]); tabernacle(y, x, zo + k * w * 0.62, g.triTop - 0.3, 0.62, place) }
  stage(g.triTop, clear, h, Math.max(1, Math.round(d.belfryLights)), 'blind')
  stage(clear, mid, h * SLIM, Math.max(1, Math.round(d.belfryLights)), 'open')
  gallery(y, [own ? [Math.min(zc - k * (h - 1.6), zc + k * (own.off - own.R - 0.1)), Math.max(zc - k * (h - 1.6), zc + k * (own.off - own.R - 0.1))] : [zc - h + 1.6, zc + h - 1.6]], g.arcadeTop + 0.55, g.triTop - 0.25, l.front, place, false)
  // A bell the height of a man, for the ear to know where the sound comes from.
  if (!coarse && !y.hung) { const r = 1.05, by = clear + (mid - clear) * 0.45; p.get('fitting', 'gold').lathe([[r, by], [r * 0.93, by + 0.16], [r * 0.7, by + 0.6], [r * 0.58, by + 1.1], [r * 0.5, by + 1.45], [r * 0.2, by + 1.62], [0, by + 1.64]], xc, zc, 24); p.get('fitting', 'timber').box([xc - h * 0.8, by + 1.6, zc - 0.16], [xc + h * 0.8, by + 1.95, zc + 0.16]) }
  const top = mid, r = h * SLIM
  const inset = own && !coarse
  if (inset) insides(y, k, own)
  else cut.box([xc - r, top - 0.3, zc - r], [xc + r, top, zc + r])
  if (s) {
    if (!inset) for (const a of faces) p.from(move(xc, 0, zc, a), () => railing(p.get('tower', 'dressed'), s, r - 0.24, r, -r, r, top))
    if (s.gargoyles === 'yes' && !coarse) for (const a of faces) p.from(move(xc, 0, zc, a), () => { for (const q of [1, -1]) gargoyle(p, r + 0.1, top - 0.05, q * r * 0.36) })
    crownTower(p, s, crownFor(d, l, id), xc, zc, top, r, (sx, sz) => !!own && sx > 0 && sz === k, d, d.crockets, coarse)
  } else if (l.spire > 2) {
    const drum = Math.min(5, l.spire * 0.12), R = own ? drumOf(r) : r * 0.9
    cut.lathe([[R, top], [R, top + drum], [R * 1.05, top + drum + 0.2], [R * 1.05, top + drum + 0.5], [R * 0.97, top + drum + 0.6]], xc, zc, 8)
    spike(p.get('spire', 'dressed'), xc, zc, top + drum + 0.6, top + l.spire, R * 0.97, coarse ? 0 : d.crockets)
    for (const a of [0, 1, 2, 3]) {
      const sx = a & 1 ? 1 : -1, sz = a & 2 ? 1 : -1, q = own ? 0.88 : 0.82; if (own && sx > 0 && sz === k) continue
      pinnacle(cut, xc + sx * r * q, zc + sz * r * q, top, Math.max(5, l.spire * 0.3), r * (own ? 0.12 : 0.17), d.crockets, coarse)
    }
    // Dormers on the four broad faces.
    if (!coarse) for (const a of faces) p.from(move(xc, 0, zc, a), () => {
      const c = p.get('spire', 'dressed'), y0 = top + drum + 0.6, hh = Math.max(3, l.spire * 0.16), w = R * 0.26, x1 = R * 0.96
      c.slab(walled([[-w, y0], [w, y0], [w, y0 + hh * 0.55], [0, y0 + hh], [-w, y0 + hh * 0.55]], [opening(w * 0.55, y0 + 0.3, y0 + hh * 0.4, w * 0.9, 6)]), x1 - 0.4, x1, 0, 1)
      for (const s of [1, -1]) { const q: Vec3[] = [[x1 - 0.1, y0 + hh * 0.55, s * w], [x1 - 0.1, y0 + hh, 0], [x1 * 0.62, y0 + hh, 0], [x1 * 0.62, y0 + hh * 0.55, s * w]]; if (s > 0) c.quad(q[0], q[1], q[2], q[3]); else c.quad(q[3], q[2], q[1], q[0]); if (s > 0) c.quad([x1 * 0.62, y0, w], [x1, y0, w], [x1, y0 + hh * 0.55, w], [x1 * 0.62, y0 + hh * 0.55, w]); else c.quad([x1, y0, -w], [x1 * 0.62, y0, -w], [x1 * 0.62, y0 + hh * 0.55, -w], [x1, y0 + hh * 0.55, -w]) }
    })
    const gold = p.get('spire', 'gold'), yy = top + l.spire; gold.lathe([[0, yy], [0.32, yy + 0.3], [0, yy + 0.62]], xc, zc, 12); gold.box([xc - 0.06, yy + 0.5, zc - 0.06], [xc + 0.06, yy + 3.2, zc + 0.06]); gold.box([xc - 0.06, yy + 2, zc - 0.75], [xc + 0.06, yy + 2.14, zc + 0.75])
  } else {
    if (!inset) for (const a of faces) p.from(move(xc, 0, zc, a), () => { const c = p.get('tower', 'dressed'); c.box([r - 0.35, top, -r], [r, top + 1.3, r]) })
    for (const a of [0, 1, 2, 3]) if (!own || !(a & 1) || (a & 2 ? 1 : -1) !== k) pinnacle(cut, xc + (a & 1 ? 1 : -1) * (r - 0.4), zc + (a & 2 ? 1 : -1) * (r - 0.4), top, 6, 0.6, d.crockets, coarse)
  }
}

/** Everything within a tower that has a stair: the turret itself, the floors of its rooms, the way to the great roof, and the walk at its top. */
function insides(y: Yard, k: 1 | -1, own: TowerStair) {
  const { d, l, p } = y, g = l.g, v = towerLevels(d, l), { xc } = v, zc = k * v.zc, r = v.slim, oak = p.get('stair', 'timber'), face = p.get('tower', 'dressed'), dark = p.get('stair', 'wall')
  const open = own.vice.doors.filter(q => q.id === 'top').map(q => ({ to: q.to, off: 0, half: HALF, y0: q.y, y1: q.y + 2.05 }))
  // Openings from the rooms lead into the passages, and the passages into the well.
  buildStair(hands(p), own, [(k * Math.PI) / 4], g.triTop + 1, [g.triTop, v.clear, v.top], open)
  spike(p.get('spire', 'dressed'), own.vice.x, own.vice.z, own.top + 0.35, own.top + 0.35 + Math.max(5, (d.stage ? crownFor(d, l, k > 0 ? 'north' : 'south').spire : l.spire) * 0.26), own.R * 0.95, d.crockets)
  // Floors of oak on joists. The bells hang above the highest of them.
  for (const [half, yy] of [[v.blind, v.room], [v.blind, v.loft], [v.open, v.clear]] as const) {
    oak.box([xc - half, yy - 0.07, zc - half], [xc + half, yy, zc + half])
    for (let i = 0, n = Math.max(3, Math.round(half / 0.45)); i < n; i++) { const x = xc - half + ((i + 0.5) * 2 * half) / n; oak.box([x - 0.09, yy - 0.33, zc - half], [x + 0.09, yy - 0.07, zc + half]) }
  }
  if (own.link) {
    // A covered bridge of stone from the tower into the great roof.
    const q = own.link, z = [k * (v.zc - v.h), q.z0 * k > 0 && k > 0 ? q.z0 : q.z1] as const, t = 0.28, lo = Math.min(...z), hi = Math.max(...z), lead = p.get('roof', 'lead'), eave = q.y1 + 0.2, ridge = eave + 0.75
    hollow(dark, [q], [{ ...q, z0: Math.min(q.z0, q.z1) - 5, z1: Math.min(q.z0, q.z1) }, { ...q, z0: Math.max(q.z0, q.z1), z1: Math.max(q.z0, q.z1) + 5 }], p.get('stair', 'dressed'))
    mass(p.get('wall', 'wall'), [{ x0: q.x0 - t, x1: q.x1 + t, y0: g.wallTop - 0.2, y1: eave, z0: lo, z1: hi }], [{ x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1, z0: lo - 1, z1: lo }, { x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1, z0: hi, z1: hi + 1 }])
    const a: Vec3[] = [[q.x1 + t + 0.1, eave, hi], [q.x1 + t + 0.1, eave, lo], [xc, ridge, lo], [xc, ridge, hi]], b: Vec3[] = [[q.x0 - t - 0.1, eave, lo], [q.x0 - t - 0.1, eave, hi], [xc, ridge, hi], [xc, ridge, lo]]
    lead.quad(a[0], a[1], a[2], a[3]); lead.quad(b[0], b[1], b[2], b[3])
    // Seen by no one, but it keeps the sun out.
    lead.quad([q.x0 - t, eave - 0.02, hi], [q.x0 - t, eave - 0.02, lo], [q.x1 + t, eave - 0.02, lo], [q.x1 + t, eave - 0.02, hi])
    face.quad([q.x0 - t, eave, lo], [xc, ridge, lo], [q.x1 + t, eave, lo], [q.x1 + t, eave, lo]); face.quad([q.x1 + t, eave, hi], [xc, ridge, hi], [q.x0 - t, eave, hi], [q.x0 - t, eave, hi])
  }
  // The walk round the foot of the spire, behind a pierced parapet. Its corner is left open for the stair.
  const c = own.trim, top = v.top
  for (const [x0, x1, z0, z1] of [[-r, c, -r, r], [c, r, -r, c]] as const) { const a = xc + x0, b = xc + x1, e = zc + (k > 0 ? z0 : -z1), f = zc + (k > 0 ? z1 : -z0); face.box([a, top - 0.3, e], [b, top, f]) }
  for (let i = 0; i < 4; i++) {
    const side = k > 0 ? 3 : 1, corner = i === 0 ? k : i === side ? -k : 0, z0 = corner < 0 ? -c : -r, z1 = corner > 0 ? c : r
    p.from(move(xc, 0, zc, (i * Math.PI) / 2), () => { const b = p.get('tower', 'dressed'); if (d.stage) railing(b, stageAt(d.stage, k > 0 ? 'north' : 'south'), r - 0.22, r, z0, z1, top); else parapet(b, r - 0.22, r, z0, z1, top) })
  }
}

/** A wall at breast height, pierced with small pointed arches, standing on y from z0 to z1. */
export function parapet(b: MeshBuilder, x0: number, x1: number, z0: number, z1: number, y: number, high = 1.02) {
  const long = z1 - z0; if (long < 0.1) return
  const n = Math.max(1, Math.ceil(long / 5.6)), each = long / n
  for (let i = 0; i < n; i++) {
    const a = z0 + each * i, c = a + each, k = Math.max(0, Math.floor((each - 0.1) / 0.7)), w = each / Math.max(1, k)
    b.slab(walled(square(a, y, c, y + high), Array.from({ length: k }, (_, j) => opening(w * 0.31, y + 0.2, y + high * 0.52, w * 0.42, 3, a + w * (j + 0.5)))), x0, x1, 0, 1)
  }
  b.box([x0 - 0.05, y + high, z0], [x1 + 0.09, y + high + 0.1, z1])
}
