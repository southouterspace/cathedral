import * as THREE from 'three'
import { MeshBuilder, type P2, type Vec3 } from '../build/mesh'
import { merge, toGeometry, type Packed } from '../build/pack'
import type { Finish, Piece } from '../build/pieces'
import { LAYERS, PARTS, TONES, type SurfaceId, type Tone } from '../build/stone'
import { board, BOARD_THICK } from './analyse'
import type { BelfryDesign, Tower } from './design'
import { layout, type FrameLayout, type Seat } from './layout'
import type { Cast } from './ring'

/** A bell with its yoke and clapper, drawn from the middle of its axle, so that it can be swung. */
export interface HungBell {
  bell: Cast; tower: Tower['id']; metal: Packed
  x: number; y: number; z: number
  /** The way it swings, how far to either side in radians, and the seconds there and back (0 when it hangs still). */
  way: 'x' | 'z'; angle: number; period: number
}
export interface BuiltBelfry {
  /** Frame and louvres in world metres, numbered for the one stone material. */
  stone: Packed
  bells: HungBell[]
}

const kind = (surface: SurfaceId, tone: Tone) => PARTS.indexOf('tower') + 32 * LAYERS.indexOf(surface) + 512 * TONES.indexOf(tone)
const OAK = kind('oak', 'oak'), LEAD = kind('lead', 'lead'), BRONZE = kind('web', 'bronze'), IRON = kind('web', 'iron')

/** A squared timber from one point to another. `wide` is measured level, `deep` across it. */
function beam(m: MeshBuilder, a: Vec3, b: Vec3, wide: number, deep = wide) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), y = to.clone().sub(from), long = y.length(); if (long < 1e-4) return
  y.divideScalar(long)
  const x = Math.abs(y.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(y).normalize(), z = x.clone().cross(y)
  const was = m.at; m.at = new THREE.Matrix4().makeBasis(x, y, z).setPosition(from); m.box([-wide / 2, 0, -deep / 2], [wide / 2, long, deep / 2]); m.at = was
}

/** The outside and then the inside of a bell, as [radius, height above the lip], in shares of its mouth. */
const OUTER: P2[] = [[0.5, 0], [0.497, 0.03], [0.468, 0.09], [0.418, 0.17], [0.372, 0.27], [0.335, 0.4], [0.31, 0.53], [0.293, 0.65], [0.279, 0.71], [0.247, 0.752], [0.16, 0.772], [0, 0.78]]
const THICK = { light: 0.062, medium: 0.07, heavy: 0.08 }
/** The section of a bell for a given casting, for the metal and for drawings alike. */
export function profile(rib: BelfryDesign['rib']) {
  const t = THICK[rib], inner: P2[] = [[0, 0.73], [0.2, 0.71], [0.25, 0.64], [0.31 - t * 0.55, 0.5], [0.335 - t * 0.6, 0.38], [0.385 - t * 0.85, 0.24], [0.43 - t, 0.13], [0.462 - t * 0.7, 0.05], [0.5 - t * 0.22, 0.004]]
  return { outer: OUTER, inner }
}
/** Where a bell's lip hangs below its axle, and how high its crown comes. */
export const crownOf = (s: Seat) => ({ lip: -s.hang.drop, crown: -s.hang.drop + s.bell.diameter * 0.78 })

function bellOf(d: BelfryDesign, s: Seat, tower: Tower['id']): HungBell {
  const D = s.bell.diameter, { lip, crown } = crownOf(s), p = profile(d.rib), cast = new MeshBuilder(), wood = new MeshBuilder(), iron = new MeshBuilder(), balanced = d.hanging === 'balanced'
  cast.lathe(p.outer.map(([r, y]) => [r * D, lip + y * D]), 0, 0, 40)
  cast.lathe([...p.inner, [0.5, 0] as P2].map(([r, y]) => [r * D, lip + y * D]), 0, 0, 40)
  // Raised rings, as founders drew them on the wax.
  for (const h of [0.1, 0.66]) { const r = OUTER.reduce((a, q, i) => (i && q[1] >= h && OUTER[i - 1][1] < h ? OUTER[i - 1][0] + ((q[0] - OUTER[i - 1][0]) * (h - OUTER[i - 1][1])) / (q[1] - OUTER[i - 1][1]) : a), 0.4) * D; cast.lathe([[r, lip + (h - 0.008) * D], [r + 0.007 * D, lip + h * D], [r - 0.002 * D, lip + (h + 0.008) * D]], 0, 0, 40) }
  // The loops of the crown go up into the yoke.
  const loop = 0.11 * D
  for (const a of [0, 1, 2]) { const u = (a * Math.PI) / 3, c = Math.cos(u) * loop, q = Math.sin(u) * loop; for (const k of [-1, 1]) beam(cast, [k * c, crown - 0.02 * D, k * q], [k * c * 0.55, crown + 0.13 * D, k * q * 0.55], 0.05 * D) }
  // The axle runs across the swing. Here the bell swings along x, and is turned at the end.
  const reach = D / 2 + 0.1, foot = crown + 0.11 * D, high = balanced ? D * 0.62 : Math.max(0.2, D * 0.2)
  wood.box([-D * 0.1, foot, -reach * 0.94], [D * 0.1, foot + high, reach * 0.94])
  if (balanced) wood.box([-D * 0.13, foot + high, -reach * 0.62], [D * 0.13, foot + high + D * 0.14, reach * 0.62])
  for (const k of [-1, 1]) {
    beam(iron, [0, 0, k * (reach - 0.05)], [0, 0, k * (reach + 0.12)], 0.05 + D * 0.03)
    beam(iron, [0, Math.min(0, foot) - 0.02, k * (reach - 0.03)], [0, Math.max(0, foot + high * 0.8), k * (reach - 0.03)], 0.07 + D * 0.03, 0.03)
    beam(iron, [0, foot - 0.02 * D, k * D * 0.17], [0, foot + high + 0.02, k * D * 0.17], D * 0.24, 0.025)
  }
  const ball = lip + 0.08 * D
  beam(iron, [0, lip + 0.72 * D, 0], [0, ball - 0.1 * D, 0], 0.035 * D); iron.lathe([[0, ball - 0.055 * D], [0.045 * D, ball - 0.03 * D], [0.06 * D, ball], [0.045 * D, ball + 0.035 * D], [0.018 * D, ball + 0.07 * D]], 0, 0, 14)
  const turn = s.way === 'z' ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : undefined
  return { bell: s.bell, tower, metal: merge([{ g: cast.build(), kind: BRONZE, at: turn }, { g: wood.build(), kind: OAK, at: turn }, { g: iron.build(), kind: IRON, at: turn }]), x: s.x, y: s.y, z: s.z, way: s.way, angle: s.hang.angle, period: s.hang.period }
}

function frameOf(m: MeshBuilder, d: BelfryDesign, f: FrameLayout) {
  const t = d.timber, h = f.side / 2, { x, z } = f.tower, thin = t * 0.75
  const P = (way: 'x' | 'z', along: number, y: number, across: number): Vec3 => (way === 'x' ? [along, y, across] : [across, y, along])
  for (const tier of f.tiers) {
    // Sills and head beams go round the frame, and each storey stands on the one below.
    for (const y of [tier.foot + t / 2, tier.head - t / 2]) for (const k of [-1, 1]) { beam(m, [x - h, y, z + k * (h - t / 2)], [x + h, y, z + k * (h - t / 2)], t); beam(m, [x + k * (h - t / 2), y, z - h + t], [x + k * (h - t / 2), y, z + h - t], t) }
    for (const a of [-1, 1]) for (const b of [-1, 1]) beam(m, [x + a * (h - t / 2), tier.foot + t, z + b * (h - t / 2)], [x + a * (h - t / 2), tier.head - t, z + b * (h - t / 2)], t)
  }
  for (const q of f.trusses) {
    const tier = f.tiers[q.tier], c = f.tower[q.way], y0 = tier.foot + t, y1 = tier.axle - 0.06
    beam(m, P(q.way, c - h + t, tier.foot + t / 2, q.at), P(q.way, c + h - t, tier.foot + t / 2, q.at), t)
    beam(m, P(q.way, q.mid, y0, q.at), P(q.way, q.mid, y1, q.at), t)
    const feet = [q.from + t / 2, q.to - t / 2]
    for (const e of feet) beam(m, P(q.way, e, y0, q.at), P(q.way, q.mid, y1 - t * 0.7, q.at), thin, t)
    // St Andrew's crosses: a second pair, from the foot of the post up to the head of the frame.
    if (d.bracing === 'crosses') for (const e of feet) beam(m, P(q.way, q.mid, y0, q.at), P(q.way, e, y1 - t * 0.7, q.at), thin, t * 0.96)
  }
  // Beams that reach into the masonry, when the frame is built into the walls.
  if (d.frame === 'walls') for (const tier of f.tiers) for (const k of [-1, 1]) for (const s of [-1, 1]) { beam(m, [x + s * (h - 0.05), tier.head - t / 2, z + k * h * 0.5], [x + s * (h + 0.35), tier.head - t / 2, z + k * h * 0.5], t); beam(m, [x + k * h * 0.5, tier.head - t / 2, z + s * (h - 0.05)], [x + k * h * 0.5, tier.head - t / 2, z + s * (h + 0.35)], t) }
}

/** Half the width of an opening at a height, under its pointed head. */
export function halfAt(o: Tower['opening'], y: number) {
  const b = o.width / 2, up = y - o.spring; if (up <= 0) return b
  if (up >= o.rise) return 0
  const R = (o.rise ** 2 + b * b) / (2 * b); return Math.max(0, Math.sqrt(Math.max(0, R * R - up * up)) - (R - b))
}
/** Heights of the outer, lower edges of the boards. */
export function boardsAt(d: Pick<BelfryDesign, 'gap'>, o: Tower['opening']) {
  const out: number[] = []; if (d.gap < 0.02) return out
  for (let y = o.sill + 0.02; y < o.spring + o.rise - 0.1; y += d.gap) out.push(y)
  return out
}
function louvresOf(m: MeshBuilder, d: BelfryDesign, t: Tower) {
  const a = (d.slope * Math.PI) / 180, deep = board(t), out = t.inside / 2 + t.wall / 2 + (deep * Math.cos(a)) / 2, o = t.opening
  for (const y of boardsAt(d, o)) {
    const w = Math.min(halfAt(o, y), halfAt(o, y + deep * Math.sin(a) * 0.5)); if (w < 0.12) continue
    for (const at of o.at) for (let face = 0; face < 4; face++) {
      m.at = new THREE.Matrix4().makeRotationY((face * Math.PI) / 2).setPosition(t.x, y, t.z).multiply(new THREE.Matrix4().makeTranslation(at, 0, out)).multiply(new THREE.Matrix4().makeRotationX(a))
      m.box([-w, 0, -deep], [w, BOARD_THICK, 0]); m.at = null
    }
  }
}

/** Every piece of the belfry, for the towers it hangs in. It needs no page, so a worker may call it. */
export function buildBelfry(d: BelfryDesign, towers: Tower[]): BuiltBelfry {
  const frames = layout(d, towers), wood = new MeshBuilder(), boards = new MeshBuilder()
  for (const f of frames) if (f.seats.length) frameOf(wood, d, f)
  // An empty tower keeps its louvres too.
  for (const t of towers) louvresOf(boards, d, t)
  return { stone: merge([{ g: wood.build(), kind: OAK }, { g: boards.build(), kind: d.covering === 'lead' ? LEAD : OAK }]), bells: frames.flatMap(f => f.seats.map(s => bellOf(d, s, f.tower.id))) }
}

/** Where a bell leans `seconds` after it was at its furthest. A quarter turn of a cosine is close enough for the eye. */
export const leanAt = (b: Pick<HungBell, 'angle' | 'period'>, seconds: number) => (b.period ? b.angle * Math.cos((2 * Math.PI * seconds) / b.period) : 0)
/** The turn and place of a bell at a given lean, for its mesh. */
export function poseOf(b: Pick<HungBell, 'x' | 'y' | 'z' | 'way'>, lean: number) {
  return new THREE.Matrix4().makeRotationAxis(b.way === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-1, 0, 0), lean).setPosition(b.x, b.y, b.z)
}
/** The whole belfry at rest in one piece, for shadows, renders and light that does not move. */
export function atRest(b: BuiltBelfry): Packed {
  const parts = [b.stone, ...b.bells.map(q => shifted(q))], n = parts.reduce((s, p) => s + p.kind.length, 0), m = parts.reduce((s, p) => s + p.idx.length, 0)
  const out: Packed = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), kind: new Float32Array(n), idx: new Uint32Array(m) }; let v = 0, i = 0
  for (const p of parts) { out.pos.set(p.pos, v * 3); out.nor.set(p.nor, v * 3); out.uv.set(p.uv, v * 2); out.kind.set(p.kind, v); for (let k = 0; k < p.idx.length; k++) out.idx[i + k] = p.idx[k] + v; v += p.kind.length; i += p.idx.length }
  return out
}
const shifted = (q: HungBell): Packed => ({ ...q.metal, pos: q.metal.pos.map((v, i) => v + [q.x, q.y, q.z][i % 3]) })

/** The same, piece by piece, for the still renderer, which gives each finish a material of its own. */
export function piecesAtRest(b: BuiltBelfry): Piece[] {
  const all = atRest(b)
  return ([[OAK, 'timber'], [LEAD, 'lead'], [BRONZE, 'bronze'], [IRON, 'iron']] as [number, Finish][]).flatMap(([k, finish]) => { const idx = all.idx.filter(i => all.kind[i] === k); return idx.length ? [{ part: 'tower' as const, finish, geometry: toGeometry({ ...all, idx }) }] : [] })
}
