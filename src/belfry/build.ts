import * as THREE from 'three'
import { MeshBuilder, type P2, type Vec3 } from '../build/mesh'
import { merge, toGeometry, type Packed } from '../build/pack'
import type { Finish, Piece } from '../build/pieces'
import { ccw, foil, poly } from '../build/shapes'
import { LAYERS, PARTS, TONES, type SurfaceId, type Tone } from '../build/stone'
import { hasNet, netAt } from '../build/bellstage'
import { lettersOf, type BelfryDesign, type BellShape, type Opening, type Tower } from './design'
import { stageAt } from './stage'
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
const OAK = kind('oak', 'oak'), LEAD = kind('lead', 'lead'), SLATE = kind('lead', 'iron'), BRONZE = kind('web', 'bronze'), IRON = kind('web', 'iron')

/** A squared timber from one point to another. `wide` is measured level, `deep` across it. */
function beam(m: MeshBuilder, a: Vec3, b: Vec3, wide: number, deep = wide) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), y = to.clone().sub(from), long = y.length(); if (long < 1e-4) return
  y.divideScalar(long)
  const x = Math.abs(y.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(y).normalize(), z = x.clone().cross(y)
  const was = m.at; m.at = new THREE.Matrix4().makeBasis(x, y, z).setPosition(from); m.box([-wide / 2, 0, -deep / 2], [wide / 2, long, deep / 2]); m.at = was
}

/** The outside of each shape, from lip to crown, as [radius, height above the lip], in shares of its mouth. */
const OUTER: Record<BellShape, P2[]> = {
  gothic: [[0.5, 0], [0.497, 0.03], [0.468, 0.09], [0.418, 0.17], [0.372, 0.27], [0.335, 0.4], [0.31, 0.53], [0.293, 0.65], [0.279, 0.71], [0.247, 0.752], [0.16, 0.772], [0, 0.78]],
  beehive: [[0.5, 0], [0.494, 0.03], [0.462, 0.08], [0.436, 0.16], [0.425, 0.28], [0.415, 0.42], [0.39, 0.55], [0.34, 0.67], [0.26, 0.765], [0.16, 0.82], [0.07, 0.838], [0, 0.84]],
  sugarloaf: [[0.5, 0], [0.495, 0.03], [0.462, 0.1], [0.42, 0.21], [0.38, 0.36], [0.345, 0.52], [0.312, 0.68], [0.276, 0.82], [0.228, 0.92], [0.15, 0.99], [0.07, 1.016], [0, 1.02]],
}
const THICK = { light: 0.062, medium: 0.07, heavy: 0.08 }
/** The section of a bell for a given casting, for the metal and for drawings alike. */
export function profile(rib: BelfryDesign['rib'], shape: BellShape = 'gothic', tall = 1): { outer: P2[]; inner: P2[] } {
  const t = THICK[rib], up = (p: P2[]) => p.map(([r, y]): P2 => [r, y * tall]), outer = OUTER[shape]
  if (shape === 'gothic') return { outer: up(outer), inner: up([[0, 0.73], [0.2, 0.71], [0.25, 0.64], [0.31 - t * 0.55, 0.5], [0.335 - t * 0.6, 0.38], [0.385 - t * 0.85, 0.24], [0.43 - t, 0.13], [0.462 - t * 0.7, 0.05], [0.5 - t * 0.22, 0.004]]) }
  // The older shapes are nearly of one thickness, but for the ring that the clapper strikes.
  const top = outer[outer.length - 1][1], inner = outer.slice(0, -2).reverse().map(([r, y]): P2 => [Math.max(0, r - t * (y < 0.01 ? 0.22 : y < 0.05 ? 0.7 : y < 0.12 ? 0.95 : 0.62)), y + (y > top * 0.75 ? -t * 0.5 : 0.004)])
  return { outer: up(outer), inner: up([[0, top - t * 0.75], ...inner]) }
}
/** Where a bell's lip hangs below its axle, and how high its crown comes. */
export const crownOf = (s: Pick<Seat, 'hang' | 'bell'>) => ({ lip: -s.hang.drop, crown: -s.hang.drop + s.bell.body })

/** Letters as the founder laid them in wax: strokes on a field four wide and six high. */
const STROKES: Record<string, string> = {
  A: '00 26 40|12 32', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43', I: '20 26|10 30|16 36', J: '46 41 30 10 01', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '20 26|06 46', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40', Y: '06 23 46|23 20', Z: '06 46 00 40',
  0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20|10 30', 2: '05 16 36 45 44 00 40', 3: '06 46 23 33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '46 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '43 13 04 05 16 36 45 41 30 00', '+': '20 26|03 43|12 14|32 34', '.': '20 21',
  cross: '20 26|04 44|15 35|10 30|03 05|43 45', lily: '20 26|24 15 26|24 35 26|22 03 04 15|22 43 44 35|12 32|20 11|20 31', star: '20 26|03 43|01 45|05 41',
}
/** Lays raised strokes on the outside of a bell. `mid` is where the sign is centred, as an angle; `foot` its height above the lip, and `high` its height. */
function relief(m: MeshBuilder, sign: string, mid: number, foot: number, high: number, lip: number, at: (y: number) => number) {
  const u = high / 6, r = Math.max(0.02, at(foot + high / 2)), P = (q: string): Vec3 => { const y = foot + +q[1] * u, a = mid - ((+q[0] - 2) * u) / r, k = at(y) + u * 0.12; return [Math.cos(a) * k, lip + y, Math.sin(a) * k] }
  for (const line of (STROKES[sign] ?? '').split('|')) { const p = line.split(' ').filter(Boolean); for (let i = 1; i < p.length; i++) beam(m, P(p[i - 1]), P(p[i]), u * 0.62, u * 0.5) }
}

function bellOf(d: BelfryDesign, s: Seat, tower: Tower['id']): HungBell {
  const D = s.bell.diameter, { lip, crown } = crownOf(s), own = d.bells[s.bell.index] ?? {}, p = profile(s.bell.rib, s.bell.shape, own.tall ?? d.tall), cast = new MeshBuilder(), wood = new MeshBuilder(), iron = new MeshBuilder(), balanced = s.how === 'balanced', H = s.bell.body
  cast.lathe(p.outer.map(([r, y]) => [r * D, lip + y * D]), 0, 0, 40)
  cast.lathe([...p.inner, [0.5, 0] as P2].map(([r, y]) => [r * D, lip + y * D]), 0, 0, 40)
  /** Half the width of the bell at a height above its lip, in metres. */
  const at = (y: number) => { const o = p.outer; for (let i = 1; i < o.length; i++) if (o[i][1] * D >= y) { const [r0, y0] = o[i - 1], [r1, y1] = o[i]; return (r0 + ((r1 - r0) * (y / D - y0)) / Math.max(1e-6, y1 - y0)) * D } return 0.02 }
  // Raised rules in pairs, as founders drew them on the wax.
  const ring = (y: number, k = 1) => { const r = at(y), q = 0.008 * D * k; cast.lathe([[r - 0.002 * D, lip + y - q], [r + 0.008 * D * k, lip + y], [at(y + q) - 0.002 * D, lip + y + q]], 0, 0, 40) }
  for (const h of [0.84, 0.68, 0.12, 0.2, 0.5].slice(0, d.rules)) { ring(h * H); ring(h * H - 0.022 * D, 0.7) }
  const said = lettersOf(own.text ?? '').trim()
  if (said) { const all = `+ ${said} `, y = 0.76 * H, r = at(y), step = Math.min(0.062 * D, (2 * Math.PI * r) / all.length), high = Math.min(0.1 * H, step * 1.28); [...all].forEach((ch, i) => { if (ch !== ' ') relief(cast, ch, -(i * step) / r, y - high / 2, high, lip, at) }) }
  if (d.badge !== 'none') for (let i = 0; i < 4; i++) relief(cast, d.badge, (i * Math.PI) / 2 + Math.PI / 4, 0.31 * H, 0.17 * D, lip, at)
  // The loops of the crown go up into the yoke.
  const loop = 0.11 * D
  if (d.loops === 'none') { cast.lathe([[0.17 * D, crown - 0.02 * D], [0.17 * D, crown + 0.03 * D], [0, crown + 0.03 * D]], 0, 0, 20); for (const k of [-1, 1]) for (const q of [-1, 1]) beam(iron, [k * 0.08 * D, crown, q * 0.1 * D], [k * 0.08 * D, crown + 0.15 * D, q * 0.1 * D], 0.03 * D) }
  else for (const a of d.loops === 'four' ? [0, 1.5] : [0, 1, 2]) { const u = (a * Math.PI) / 3, c = Math.cos(u) * loop, q = Math.sin(u) * loop; for (const k of [-1, 1]) beam(cast, [k * c, crown - 0.02 * D, k * q], [k * c * 0.55, crown + 0.13 * D, k * q * 0.55], 0.05 * D) }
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
  beam(iron, [0, lip + H * 0.92, 0], [0, ball - 0.1 * D, 0], 0.035 * D); iron.lathe([[0, ball - 0.055 * D], [0.045 * D, ball - 0.03 * D], [0.06 * D, ball], [0.045 * D, ball + 0.035 * D], [0.018 * D, ball + 0.07 * D]], 0, 0, 14)
  const turn = s.way === 'z' ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : undefined
  return { bell: s.bell, tower, metal: merge([{ g: cast.build(), kind: BRONZE, at: turn }, { g: wood.build(), kind: OAK, at: turn }, { g: iron.build(), kind: IRON, at: turn }]), x: s.x, y: s.y, z: s.z, way: s.way, angle: s.hang.angle, period: s.hang.period }
}

function frameOf(m: MeshBuilder, iron: MeshBuilder, d: BelfryDesign, f: FrameLayout) {
  const t = d.timber, h = f.side / 2, { x, z } = f.tower, r = t * d.brace, thin = r * 0.75, p = t * d.post
  const P = (way: 'x' | 'z', along: number, y: number, across: number): Vec3 => (way === 'x' ? [along, y, across] : [across, y, along])
  for (const tier of f.tiers) {
    // Sills and head beams go round the frame, and each storey stands on the one below.
    for (const y of [tier.foot + t / 2, tier.head - t / 2]) for (const k of [-1, 1]) { beam(m, [x - h, y, z + k * (h - t / 2)], [x + h, y, z + k * (h - t / 2)], t); beam(m, [x + k * (h - t / 2), y, z - h + t], [x + k * (h - t / 2), y, z + h - t], t) }
    for (const a of [-1, 1]) for (const b of [-1, 1]) beam(m, [x + a * (h - t / 2), tier.foot + t, z + b * (h - t / 2)], [x + a * (h - t / 2), tier.head - t, z + b * (h - t / 2)], t)
  }
  for (const q of f.trusses) {
    const tier = f.tiers[q.tier], c = f.tower[q.way], y0 = tier.foot + t, y1 = tier.axle - 0.06
    beam(m, P(q.way, c - h + t, tier.foot + t / 2, q.at), P(q.way, c + h - t, tier.foot + t / 2, q.at), t)
    beam(m, P(q.way, q.mid, y0, q.at), P(q.way, q.mid, y1, q.at), p)
    const feet = [q.from + t / 2, q.to - t / 2]
    for (const e of feet) beam(m, P(q.way, e, y0, q.at), P(q.way, q.mid, y1 - t * 0.7, q.at), thin, r)
    // Straps of iron hold the braces to the sill and to the post.
    if (d.joints === 'strapped') for (const e of feet) for (const s of [-1, 1]) { const o = q.at + s * (Math.max(t, r) / 2 + 0.012), up = (k: number): Vec3 => P(q.way, e + (q.mid - e) * k, y0 + (y1 - t * 0.7 - y0) * k, o); beam(iron, P(q.way, e, tier.foot + 0.03, o), up(0.16), 0.02, t * 0.3); beam(iron, up(0.84), P(q.way, q.mid, y1 - t * 0.4, o), 0.02, t * 0.3) }
    // St Andrew's crosses: a second pair, from the foot of the post up to the head of the frame.
    if (d.bracing === 'crosses') for (const e of feet) beam(m, P(q.way, q.mid, y0, q.at), P(q.way, e, y1 - t * 0.7, q.at), thin, r * 0.96)
  }
  // Beams that reach into the masonry, when the frame is built into the walls.
  if (d.frame === 'walls') for (const tier of f.tiers) for (const k of [-1, 1]) for (const s of [-1, 1]) { beam(m, [x + s * (h - 0.05), tier.head - t / 2, z + k * h * 0.5], [x + s * (h + 0.35), tier.head - t / 2, z + k * h * 0.5], t); beam(m, [x + k * h * 0.5, tier.head - t / 2, z + s * (h - 0.05)], [x + k * h * 0.5, tier.head - t / 2, z + s * (h + 0.35)], t) }
}

/** Half the width of an opening at a height, under its pointed head. */
export function halfAt(o: Opening, y: number) {
  const b = o.width / 2, up = y - o.spring; if (up <= 0) return b
  if (up >= o.rise) return 0
  const R = (o.rise ** 2 + b * b) / (2 * b); return Math.max(0, Math.sqrt(Math.max(0, R * R - up * up)) - (R - b))
}
/** Heights of the outer, lower edges of the boards. */
export function boardsAt(d: Pick<BelfryDesign, 'gap'>, o: Opening) {
  const out: number[] = []; if (d.gap < 0.02) return out
  for (let y = o.sill + 0.02; y < o.spring + o.rise - 0.1; y += d.gap) out.push(y)
  return out
}
/** How far the outer edges of the boards stand from the middle of the tower: behind the stone bars, if there are any. */
export const boardsOut = (d: BelfryDesign, t: Tower) => t.inside / 2 + t.wall - (hasNet(stageAt(d, t.id)) ? netAt(t.wall) + 0.17 : 0) - d.recess
/** The outer edge of a board from -w to w, as the carpenter cuts it. */
export function edgeOf(edge: BelfryDesign['edge'], w: number): P2[] {
  if (edge === 'plain' || edge === 'pierced') return [[w, 0], [-w, 0]]
  const n = Math.max(2, Math.round((2 * w) / (edge === 'teeth' ? 0.2 : 0.26))), e = (2 * w) / n, out: P2[] = []
  for (let i = 0; i < n; i++) { const x = w - i * e; if (edge === 'teeth') out.push([x, 0], [x - e / 2, 0.1]); else for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI; out.push([x - e / 2 + (Math.cos(a) * e) / 2, Math.sin(a) * e * 0.42]) } }
  return [...out, [-w, 0]]
}
function louvresOf(m: MeshBuilder, d: BelfryDesign, t: Tower) {
  const a = (d.slope * Math.PI) / 180, deep = d.board, out = boardsOut(d, t), th = d.boardThick
  for (const o of t.openings) for (const y of boardsAt(d, o)) {
    const w = Math.min(halfAt(o, y), halfAt(o, y + deep * Math.sin(a) * 0.5)); if (w < 0.12) continue
    const plate = d.edge === 'plain' ? null : board(d, w, deep)
    for (const at of o.at) for (let face = 0; face < 4; face++) {
      m.at = new THREE.Matrix4().makeRotationY((face * Math.PI) / 2).setPosition(t.x, y, t.z).multiply(new THREE.Matrix4().makeTranslation(at, 0, out)).multiply(new THREE.Matrix4().makeRotationX(a))
      if (plate) m.addGeometry(plate.clone(), (x, v, z) => [x, th - z, v], (x, v, z) => [x, -z, v]); else m.box([-w, 0, -deep], [w, th, 0])
      m.at = null
    }
  }
}
function board(d: BelfryDesign, w: number, deep: number) {
  const s = poly(new THREE.Shape(), ccw([[-w, -deep], [w, -deep], ...edgeOf(d.edge, w)]))
  if (d.edge === 'pierced') for (let i = 0, n = Math.max(1, Math.floor((2 * w) / 0.22)); i < n; i++) s.holes.push(poly(new THREE.Path(), foil((i + 0.5 - n / 2) * ((2 * w) / n), -Math.min(0.11, deep * 0.3), 0.06, 4, 2)))
  return new THREE.ExtrudeGeometry(s, { depth: d.boardThick, curveSegments: 1, bevelEnabled: false })
}

/** Every piece of the belfry, for the towers it hangs in. It needs no page, so a worker may call it. */
export function buildBelfry(d: BelfryDesign, towers: Tower[]): BuiltBelfry {
  const frames = layout(d, towers), wood = new MeshBuilder(), boards = new MeshBuilder(), straps = new MeshBuilder()
  for (const f of frames) if (f.seats.length) frameOf(wood, straps, d, f)
  // An empty tower keeps its louvres too.
  for (const t of towers) louvresOf(boards, d, t)
  return { stone: merge([{ g: wood.build(), kind: OAK }, { g: boards.build(), kind: d.covering === 'lead' ? LEAD : d.covering === 'slate' ? SLATE : OAK }, ...(straps.idx.length ? [{ g: straps.build(), kind: IRON }] : [])]), bells: frames.flatMap(f => f.seats.map(s => bellOf(d, s, f.tower.id))) }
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
  return ([[OAK, 'timber'], [LEAD, 'lead'], [SLATE, 'lead'], [BRONZE, 'bronze'], [IRON, 'iron']] as [number, Finish][]).flatMap(([k, finish]) => { const idx = all.idx.filter(i => all.kind[i] === k); return idx.length ? [{ part: 'tower' as const, finish, geometry: toGeometry({ ...all, idx }) }] : [] })
}
