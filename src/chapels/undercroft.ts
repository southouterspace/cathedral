import * as THREE from 'three'
import { walled, type Yard } from '../build/front'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { shaft, type Part } from '../build/pieces'
import { archPoints, foil, opening, ribProfile } from '../build/shapes'
import { face } from '../heights/cut'
import { buildFlight } from '../heights/vice'
import { THROAT, type Crypt, type Ring } from './crypt'

const spin = (a: number, x = 0, z = 0) => new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z)
/** The vault of two crossing barrels: over any spot the higher of the two. */
const groin = (a: number, b: number, rise: number) => (x: number, z: number) => rise * Math.max(Math.sqrt(Math.max(0, 1 - (x / a) ** 2)), Math.sqrt(Math.max(0, 1 - (z / b) ** 2)))

/** Four webs that meet over the middle of a cell `a` by `b` to either side of it, seen from below. */
function cell(web: MeshBuilder, a: number, b: number, n: number, at: (x: number, z: number) => Vec3) {
  for (const dir of [0, 1, 2, 3]) web.surface(n, n, (u, v) => {
    const s = Math.max(1e-4, Math.sin((u * Math.PI) / 2)), t = Math.sin((v - 0.5) * Math.PI), k = dir % 2 ? -1 : 1
    return dir < 2 ? at(k * s * a, k * s * t * b) : at(-k * s * t * a, k * s * b)
  }, (u, v) => [u * (dir < 2 ? a : b), (v - 0.5) * 2 * (dir < 2 ? b : a)], false)
}
/** A block with its lower corners rounded off, as the first builders of columned crypts cut it. */
function block(b: MeshBuilder, r: number, y0: number, y1: number, x: number, z: number) {
  const s = r * 1.45, slab = 0.08, h = y1 - slab - y0
  b.lathe([[r * 1.12, y0 - 0.05], [r * 1.16, y0 - 0.02], [r * 1.02, y0]], x, z, 16)
  b.lathe(Array.from({ length: 7 }, (_, i): P2 => { const a = (i / 6) * (Math.PI / 2); return [r + (s * 1.28 - r) * Math.sin(a), y0 + h * 0.75 * (1 - Math.cos(a))] }), x, z, 20)
  b.box([x - s, y0 + h * 0.42, z - s], [x + s, y1 - slab, z + s]); b.frustum([x, z], [s * 1.02, s * 1.02], y1 - slab, [s * 1.22, s * 1.22], y1)
}
/** A casket for relics in the shape of a small church, gilded, with a row of arches along it. Its length runs across. */
export function casket(y: Yard, x: number, v: number, z: number, long: number, part: Part = 'crypt') {
  const { p, coarse } = y, g = p.get(part === 'crypt' ? 'fitting' : part, 'gold'), h = long * 0.36, d = long * 0.22, w = long / 2
  g.box([x - w - 0.05, v, z - d - 0.05], [x + w + 0.05, v + 0.07, z + d + 0.05]); g.box([x - w, v + 0.07, z - d], [x + w, v + h, z + d])
  for (const k of [1, -1]) { face(g, [[x - w - 0.04, v + h, z + k * (d + 0.03)], [x + w + 0.04, v + h, z + k * (d + 0.03)], [x + w + 0.04, v + h * 1.75, z], [x - w - 0.04, v + h * 1.75, z]], [0, 1, k]); face(g, [[x + k * w, v + h, z - d], [x + k * w, v + h, z + d], [x + k * w, v + h * 1.75, z], [x + k * w, v + h * 1.75, z]], [k, 0, 0]) }
  if (coarse) return
  const n = 6, a = (2 * w) / n, blue = p.get(part, 'azure')
  for (const k of [1, -1]) for (let i = 0; i < n; i++) {
    const c = x - w + a * (i + 0.5), q = a * 0.34, arch: P2[] = [[c - q, v + 0.11], ...archPoints(q, q, v + h - q - 0.05, 5, c), [c + q, v + 0.11]]
    blue.slabZ(walled(arch, []), k > 0 ? z + d - 0.002 : z - d - 0.006, k > 0 ? z + d + 0.006 : z - d + 0.002)
    g.lathe([[0.012, v + 0.1], [0.012, v + h - q]], c - a / 2, z + k * (d + 0.012), 6)
  }
  for (let i = 0; i <= 10; i++) g.lathe([[0.012, v + h * 1.72], [0.022, v + h * 1.8], [0.012, v + h * 1.88], [0, v + h * 1.92]], x - w + (i / 10) * 2 * w, z, 6)
}
/** An altar whose back is to the east. */
function table(y: Yard, x: number, v: number, z: number, w: number) {
  const { p, coarse } = y, t = p.get('fitting', 'dressed')
  t.box([x - w, v, z - 0.35], [x + w, v + 0.94, z + 0.35]); if (coarse) return
  t.box([x - w - 0.08, v + 0.94, z - 0.42], [x + w + 0.08, v + 1.04, z + 0.42]); p.get('fitting', 'linen').box([x - w + 0.15, v + 0.8, z - 0.3], [x + w - 0.15, v + 1.052, z + 0.43])
  for (const k of [1, -1]) candle(y, x + k * (w - 0.12), v + 1.05, z + 0.12, true)
}
function candle({ p }: Yard, x: number, v: number, z: number, stand = false) {
  if (stand) { p.get('fitting', 'gold').lathe([[0.08, v], [0.028, v + 0.05], [0.02, v + 0.24], [0.055, v + 0.27], [0.02, v + 0.29]], x, z, 8); v += 0.28 }
  p.get('fitting', 'wax').lathe([[0.022, v], [0.02, v + 0.22], [0, v + 0.22]], x, z, 6); p.get('fitting', 'flame').lathe([[0, v + 0.22], [0.016, v + 0.25], [0.02, v + 0.28], [0, v + 0.36]], x, z, 6)
}
/** The walls and steps of a flight, and what keeps a walker from falling into it. */
function flight(y: Yard, c: Crypt, w: { x0: number; x1: number; z0: number; z1: number }) {
  const x = (w.x0 + w.x1) / 2
  buildFlight(y.p.get('crypt', 'dressed'), { from: [x, 0, w.z1], to: [x, c.floor, w.z0], width: w.x1 - w.x0, aim: Math.abs(c.floor) / c.down })
}

/** The room under the choir, with the stairs down to it, and for a hall the raised choir over it. */
export function undercroft(y: Yard) {
  const c = y.l.crypt; if (!c) return
  if (c.kind === 'hall') hall(y, c); else if (c.ring) galleries(y, c, c.ring); else shrine(y, c)
}

function hall(y: Yard, c: Crypt) {
  const { p, l, d, coarse } = y, g = l.g, leaves = d.chapels!.heads === 'leaves', wall = p.get('crypt', 'wall'), cut = p.get('crypt', 'dressed'), pave = p.get('floor', 'paving'), H = c.half, E = -l.east, edge = g.a + 0.15, over = c.raise + 0.9
  const spring = c.floor + (c.crown - c.floor) * 0.66, rise = c.crown - spring
  // ---- The floor below, and the choir's own floor over the vaults
  const fan = (R: number, v: number, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI; face(pave, [[0, v, E], [Math.cos(a) * R, v, E - Math.sin(a) * R], [Math.cos(b) * R, v, E - Math.sin(b) * R], [0, v, E]], [0, 1, 0]) } }
  face(pave, [[-H, c.floor, c.front], [H, c.floor, c.front], [H, c.floor, E], [-H, c.floor, E]], [0, 1, 0]); fan(H + 0.02, c.floor, 24)
  face(pave, [[-edge, c.raise, c.front], [edge, c.raise, c.front], [edge, c.raise, E], [-edge, c.raise, E]], [0, 1, 0]); fan(g.a + 0.1, c.raise, l.sides)

  // ---- Its walls. Grilles between the piers give the shrine a little light, and let those in the aisles look down to it.
  const mids = Array.from({ length: l.choir }, (_, i) => -(l.corner + (i + 0.5) * g.L)).map(z => c.west - (Math.round((c.west - z) / c.long - 0.5) + 0.5) * c.long), gh = Math.min(0.72, c.long * 0.3), sill = 0.3, gs = Math.min(0.72, c.crown - 0.75)
  const holes = mids.map(z => opening(gh, sill, gs, 0.42, coarse ? 3 : 8, z)), side = walled([[c.front, c.floor], [E, c.floor], [E, c.raise], [c.front, c.raise]], holes)
  for (const k of [1, -1]) {
    wall.slab(side, Math.min(k * H, k * edge), Math.max(k * H, k * edge), 0, 1)
    if (coarse) continue
    const iron = p.get('crypt', 'iron'), x = k * (g.a - 0.1)
    for (const z of mids) {
      for (let i = -4; i <= 4; i++) { const q = (i * gh) / 4.6, top = gs + 0.42 * Math.sqrt(Math.max(0, 1 - (q / gh) ** 2)) - 0.02; iron.box([x - 0.012, sill, z + q - 0.012], [x + 0.012, top, z + q + 0.012]) }
      for (const v of [sill + 0.18, gs - 0.06]) iron.box([x - 0.016, v - 0.014, z - gh], [x + 0.016, v + 0.014, z + gh])
    }
  }
  wall.surface(coarse ? 8 : 40, 1, (u, v) => { const a = u * Math.PI; return [Math.cos(a) * H, c.floor + (c.raise - 0.2 - c.floor) * v, E - Math.sin(a) * H] }, (u, v) => [u * Math.PI * H, v * (c.raise - c.floor)], true)
  for (let i = 0; i < l.sides; i++) p.from(spin((i * 2 + 1) * l.half, 0, E), () => {
    const hw = l.apothem * Math.tan(l.half) + 0.12, b = p.get('crypt', 'wall')
    b.box([l.apothem - 0.4, -0.1, -hw], [l.apothem + 0.15, c.raise, hw]); parapet(y, l.apothem - 0.12, l.apothem + 0.12, -hw, hw, c.raise)
  })
  const door = 0.55, doorway = (k: number): P2[] => { const x = k * (c.wells[0].x0 + c.wells[0].x1) / 2, a: P2[] = [[x - door, c.floor], ...archPoints(door, door, c.floor + 1.62, coarse ? 3 : 8, x), [x + door, c.floor]]; return a }
  // The wall towards the nave, with a door at the foot of each stair.
  wall.slabZ(walled([[-edge, c.floor], ...doorway(-1), ...doorway(1), [edge, c.floor], [edge, c.raise], [-edge, c.raise]], []), c.west, c.front, 1)

  // ---- The steps up to the choir, and a stair down on either hand
  const steps = p.get('fitting', coarse ? 'dressed' : 'marble'), going = (c.start - c.front) / c.count, rise1 = c.raise / c.count
  for (let i = 0; i < c.count; i++) steps.box([-c.side, i * rise1, c.front - 0.01], [c.side, (i + 1) * rise1, c.start - i * going], true)
  const well = c.wells[0].x1 - c.wells[0].x0
  for (const w of c.wells) flight(y, c, w)
  for (const k of [1, -1]) {
    const slope: P2[] = [[c.front, c.floor], [c.start, c.floor], [c.start, 0.9], [c.front, over]], a = k * c.side, b = k * (c.side + 0.3), e = k * (c.side + 0.3 + well), f = k * (c.side + 0.6 + well)
    cut.slab(walled(slope, []), Math.min(a, b), Math.max(a, b), 0, 1); cut.box([Math.min(e, f), c.floor, c.front], [Math.max(e, f), 0.9, c.start])
    parapet(y, c.front, c.front + 0.24, Math.min(b, k * edge), Math.max(b, k * edge), c.raise, true)
    parapet(y, Math.min(k * (g.a - 0.12), k * (g.a + 0.12)), Math.max(k * (g.a - 0.12), k * (g.a + 0.12)), E, c.front + 0.24, c.raise)
    if (coarse) continue
    for (const x of [(a + b) / 2, (e + f) / 2]) { cut.box([x - 0.19, 0, c.start - 0.1], [x + 0.19, 1.05, c.start + 0.28]); cut.frustum([x, c.start + 0.09], [0.24, 0.24], 1.05, [0.05, 0.05], 1.32); cut.lathe([[0.05, 1.3], [0.1, 1.38], [0.07, 1.46], [0, 1.5]], x, c.start + 0.09, 10) }
  }

  // ---- Groined vaults on short columns, held back from the curved wall
  const inside = (x: number, z: number): P2 => { const past = E - z, q = Math.hypot(x, past); return past > 0 && q > H + 0.06 ? [(x * (H + 0.06)) / q, E - (past * (H + 0.06)) / q] : [Math.max(-H - 0.06, Math.min(H + 0.06, x)), z] }
  const web = p.get('crypt', 'web'), Y = groin(c.wide / 2, c.long / 2, rise), wallX = (z: number) => (z < E ? Math.sqrt(Math.max(0, H * H - (E - z) ** 2)) : H)
  for (let j = 0; ; j++) {
    const z = c.west - (j + 0.5) * c.long; if (z + c.long / 2 < E - H + 0.1) break
    for (let i = 0; i < c.aisles; i++) {
      const x = -H + (i + 0.5) * c.wide, near = Math.max(0, Math.abs(x) - c.wide / 2), past = Math.max(0, E - z - c.long / 2); if (past > 0 && Math.hypot(near, past) > H - 0.05) continue
      cell(web, c.wide / 2, c.long / 2, coarse ? 3 : 8, (a, b) => { const q = inside(x + a, z + b); return [q[0], spring + Y(a, b), q[1]] })
    }
  }
  if (!coarse) {
    const round = (h: number, t: number) => spring - 0.02 + (rise - 0.06) * Math.sqrt(Math.max(0, 1 - (t / h) ** 2)), arch = (at: (t: number) => P2, h: number, out: Vec3) => { const path = Array.from({ length: 13 }, (_, i): Vec3 => { const t = -Math.cos((i / 12) * Math.PI) * h, [x, z] = at(t); return [x, round(h, t), z] }); if (path.every(q => q[2] > E || Math.hypot(q[0], E - q[2]) < H + 0.05)) p.get('crypt', 'dressed').sweep(path, out, ribProfile(0.13, 0.1, 'chamfer')) }
    for (let j = 0; ; j++) { const z = c.west - j * c.long; if (z < E - H) break; for (let i = 0; i < c.aisles; i++) if (j) arch(t => [-H + (i + 0.5) * c.wide + t, z], c.wide / 2, [0, 0, 1]); for (let i = 1; i < c.aisles; i++) arch(t => [-H + i * c.wide, z - c.long / 2 + t], c.long / 2, [-1, 0, 0]) }
  }
  const post = (x: number, z: number) => {
    if (coarse) { cut.box([x - c.r, c.floor, z - c.r], [x + c.r, spring, z + c.r]); return }
    cut.box([x - c.r * 1.5, c.floor, z - c.r * 1.5], [x + c.r * 1.5, c.floor + 0.12, z + c.r * 1.5])
    if (leaves) shaft(cut, c.r, c.floor + 0.12, spring, x, z, { base: 0.2, cap: 0.42, seg: 18, leaves: 8, carving: d })
    else { shaft(cut, c.r, c.floor + 0.12, spring - 0.36, x, z, { base: 0.2, cap: 0, seg: 18, carving: d }); block(cut, c.r, spring - 0.38, spring, x, z) }
  }
  for (const [x, z] of c.columns) post(x, z)
  for (let j = 1; c.west - j * c.long > E - 0.01; j++) for (const k of [1, -1]) post(k * wallX(c.west - j * c.long), c.west - j * c.long)
  for (let i = 1; i < c.aisles; i++) post(-H + i * c.wide, c.west)

  // ---- The altar of the crypt, under the high altar's own, and lights
  const zA = c.altar; cut.box([-1.05, c.floor, zA - 0.75], [1.05, c.floor + 0.14, zA + 0.72]); table(y, 0, c.floor + 0.14, zA, 0.8)
  casket(y, 0, c.floor + 1.2, zA - 0.12, 0.95)
  if (!coarse) for (const [x, z] of c.columns.filter((_, i) => i % 5 === 2)) { p.get('fitting', 'iron').box([x - 0.3, c.floor + 1.5, z - 0.012], [x, c.floor + 1.524, z + 0.012]); p.get('fitting', 'iron').lathe([[0.01, c.floor + 1.51], [0.06, c.floor + 1.54], [0.06, c.floor + 1.55], [0.01, c.floor + 1.545]], x - 0.3, z, 10); candle(y, x - 0.3, c.floor + 1.545, z) }
}

/** A wall to the height of the hip, pierced with four-leaved openings. `across` runs it along x instead of z. */
function parapet(y: Yard, t0: number, t1: number, s0: number, s1: number, v: number, across = false) {
  const { p, coarse } = y, b = p.get('crypt', 'dressed'), long = s1 - s0; if (long < 0.2) return
  const n = Math.max(1, Math.round(long / 0.72)), q = long / n, shape = walled([[s0, v], [s1, v], [s1, v + 0.78], [s0, v + 0.78]], coarse || q < 0.55 ? [] : Array.from({ length: n }, (_, i) => foil(s0 + q * (i + 0.5), v + 0.4, 0.27, 4, 4)))
  if (across) { b.slabZ(shape, t0 + 0.04, t1 - 0.04, 1); b.box([s0, v + 0.78, t0 - 0.03], [s1, v + 0.9, t1 + 0.03]) } else { b.slab(shape, t0 + 0.04, t1 - 0.04, 0, 1); b.box([t0 - 0.03, v + 0.78, s0], [t1 + 0.03, v + 0.9, s1]) }
}

function shrine(y: Yard, c: Crypt) {
  const { p, coarse } = y, wall = p.get('crypt', 'wall'), cut = p.get('crypt', 'dressed'), H = c.half, f = c.floor, zc = (c.west + c.east) / 2, top = f + 2.1, half = 0.5, inner = c.wells[0].x0, outer = c.wells[0].x1
  const inwards = (q: [Vec3, Vec3, Vec3, Vec3], n: Vec3) => face(wall, q, n)
  // ---- The chamber: four walls, two of them open to the passages, under one groined vault on corner shafts
  face(p.get('floor', 'paving'), [[-H, f, c.west], [H, f, c.west], [H, f, c.east], [-H, f, c.east]], [0, 1, 0])
  const way: P2[] = [[zc - half, f], ...archPoints(half, half, top - half, coarse ? 3 : 10, zc), [zc + half, f]]
  for (const k of [1, -1]) wall.slab(walled([[c.east, f], ...way, [c.west, f], [c.west, c.crown + 0.02], [c.east, c.crown + 0.02]], []), k > 0 ? H : -H - 0.3, k > 0 ? H + 0.3 : -H, 0, 1)
  for (const [z, n] of [[c.west, -1], [c.east, 1]]) inwards([[-H, f, z], [H, f, z], [H, c.crown + 0.02, z], [-H, c.crown + 0.02, z]], [0, 0, n])
  const spring = f + 1.3, rise = c.crown - spring, Y = groin(H, H, rise)
  cell(p.get('crypt', 'web'), H, H, coarse ? 3 : 10, (x, z) => [x, spring + Y(x, z), zc + z])
  if (!coarse) for (const i of [1, -1]) for (const k of [1, -1]) shaft(cut, c.r, f, spring + 0.04, i * (H - 0.1), zc + k * (H - 0.1), { base: 0.2, cap: 0.3, seg: 12, leaves: 6, carving: y.d })

  // ---- On each side a flight, a turn, and a passage in
  for (const [i, w] of c.wells.entries()) {
    const k = i ? -1 : 1; flight(y, c, w)
    const zEnd = zc - half, a = k * inner, b = k * outer
    face(p.get('floor', 'paving'), [[w.x0, f, w.z0], [w.x1, f, w.z0], [w.x1, f, zEnd], [w.x0, f, zEnd]], [0, 1, 0]); face(p.get('floor', 'paving'), [[k * H, f, zc + half], [a, f, zc + half], [a, f, zEnd], [k * H, f, zEnd]], [0, 1, 0])
    // The outer side runs the whole length; the inner one stops at the passage.
    inwards([[b, f, zEnd], [b, f, w.z1], [b, 0, w.z1], [b, 0, zEnd]], [-k, 0, 0]); inwards([[a, f, zc + half], [a, f, w.z1], [a, 0, w.z1], [a, 0, zc + half]], [k, 0, 0])
    inwards([[w.x0, f, zEnd], [w.x1, f, zEnd], [w.x1, top, zEnd], [w.x0, top, zEnd]], [0, 0, 1])
    for (const [z, n] of [[zc + half, -1], [zEnd, 1]]) inwards([[k * (H + 0.29), f, z], [a, f, z], [a, top, z], [k * (H + 0.29), top, z]], [0, 0, n])
    inwards([[w.x0, top, zEnd], [w.x1, top, zEnd], [w.x1, top, w.z0], [w.x0, top, w.z0]], [0, -1, 0]); inwards([[k * (H + 0.29), top, zEnd], [a, top, zEnd], [a, top, zc + half], [k * (H + 0.29), top, zc + half]], [0, -1, 0])
    inwards([[w.x0, top, w.z0], [w.x1, top, w.z0], [w.x1, 0, w.z0], [w.x0, 0, w.z0]], [0, 0, 1])
    parapet(y, w.x0 - 0.2, w.x0, w.z0 - 0.2, w.z1, 0); parapet(y, w.x1, w.x1 + 0.2, w.z0 - 0.2, w.z1, 0); parapet(y, w.z0 - 0.2, w.z0, w.x0, w.x1, 0, true)
  }
  // ---- The shrine
  cut.box([-1, f, c.east], [1, f + 0.12, c.altar + 0.6]); table(y, 0, f + 0.12, c.altar, 0.75); casket(y, 0, f + 1.18, c.altar - 0.12, 0.95)
  if (!coarse) for (const k of [1, -1]) { const x = k * 1.25, z = c.altar + 0.1; p.get('fitting', 'gold').lathe([[0.16, f], [0.14, f + 0.05], [0.04, f + 0.12], [0.03, f + 0.9], [0.09, f + 0.96], [0.02, f + 0.98]], x, z, 12); candle(y, x, f + 0.97, z) }
}

/** Two vaulted galleries under the aisles, a bend that joins them, and deep chapels off the bend. */
function galleries(y: Yard, c: Crypt, r: Ring) {
  const { p, l, coarse } = y, wall = p.get('crypt', 'wall'), web = p.get('crypt', 'web'), pave = p.get('floor', 'paving'), E = -l.east, f = c.floor, h = c.half, mid = (r.ri + r.ro) / 2, rise = c.crown - r.spring, top = c.crown + 0.05
  /** Works facing out from the middle of the bend at the angle `a`: outwards is -z, and x runs back along it. */
  const facing = (a: number, work: () => void) => p.from(spin(a - Math.PI / 2, 0, E), work)
  const round = (t: number) => r.spring - 0.02 + (rise - 0.08) * Math.sqrt(Math.max(0, 1 - (t / h) ** 2)), n = coarse ? 3 : 9
  /** A flat pilaster against each wall, with a band of stone from one to the other. The gallery runs along x here, and `m` is its middle. */
  const bay = (m: number, lit: boolean) => {
    const b = p.get('crypt', 'dressed'); if (coarse) return
    for (const k of [1, -1]) { const a = m + k * h, e = m + k * (h - 0.13); b.box([-0.28, f, Math.min(a, e)], [0.28, r.spring - 0.1, Math.max(a, e)]); b.box([-0.33, f, Math.min(a, m + k * (h - 0.18))], [0.33, f + 0.22, Math.max(a, m + k * (h - 0.18))]); b.box([-0.34, r.spring - 0.12, Math.min(a, m + k * (h - 0.2))], [0.34, r.spring + 0.02, Math.max(a, m + k * (h - 0.2))]) }
    b.sweep(Array.from({ length: 17 }, (_, i): Vec3 => { const t = -Math.cos((i / 16) * Math.PI) * h; return [0, round(t), m + t] }), [-1, 0, 0], ribProfile(0.27, 0.1, 'chamfer'))
    if (lit) { const z = m + h - 0.32, iron = p.get('fitting', 'iron'); iron.box([-0.012, f + 1.62, z], [0.012, f + 1.644, m + h - 0.12]); iron.lathe([[0.01, f + 1.63], [0.06, f + 1.66], [0.06, f + 1.67], [0.01, f + 1.665]], 0, z, 10); candle(y, 0, f + 1.665, z) }
  }

  // ---- The galleries, with a stair down into the west end of each
  const step = (c.west - E) / r.straight, Y = groin(h, step / 2, rise)
  for (const [i, q] of c.wells.entries()) {
    const k = i ? -1 : 1, a = k * r.ri, b = k * r.ro, x0 = Math.min(a, b), x1 = Math.max(a, b), xw = (q.x0 + q.x1) / 2, door = 0.6
    face(pave, [[x0, f, c.front], [x1, f, c.front], [x1, f, E], [x0, f, E]], [0, 1, 0])
    for (const [x, s] of [[a, k], [b, -k]]) face(wall, [[x, f, c.west], [x, f, E], [x, top, E], [x, top, c.west]], [s, 0, 0])
    wall.slabZ(walled([[x0 - 0.1, f], [xw - door, f], ...archPoints(door, door, f + 1.65, coarse ? 3 : 8, xw), [xw + door, f], [x1 + 0.1, f], [x1 + 0.1, 0], [x0 - 0.1, 0]], []), c.west, c.front, 1)
    for (let j = 0; j < r.straight; j++) cell(web, h, step / 2, n, (x, z) => [k * mid + x, r.spring + Y(x, z), c.west - (j + 0.5) * step + z])
    for (let j = 1; j <= r.straight; j++) p.from(spin(k * Math.PI / 2, 0, c.west - j * step), () => bay(mid, j % 2 === 1))
    flight(y, c, q)
    for (const [x, s] of [[q.x0, 1], [q.x1, -1]]) face(wall, [[x, f, q.z0], [x, f, q.z1], [x, 0, q.z1], [x, 0, q.z0]], [s, 0, 0])
    parapet(y, q.x0 - 0.2, q.x0, q.z0 - 0.2, q.z1, 0); parapet(y, q.x1, q.x1 + 0.2, q.z0 - 0.2, q.z1, 0); parapet(y, q.z0 - 0.2, q.z0, q.x0, q.x1, 0, true)
  }

  // ---- The bend
  const turn = Math.PI / r.bend, along = (turn * mid) / 2, B = groin(along, h, rise), arc = (R: number, a0: number, a1: number, inwards: boolean) => { const m = Math.max(1, Math.ceil((a1 - a0) / (coarse ? 0.3 : 0.06))); wall.surface(m, 1, (u, v) => { const a = a0 + (a1 - a0) * u; return [Math.cos(a) * R, f + (top - f) * v, E - Math.sin(a) * R] }, (u, v) => [(a0 + (a1 - a0) * u) * R, v * (top - f)], inwards) }
  for (let i = 0, m = coarse ? 12 : 48; i < m; i++) { const q = (a: number, R: number): Vec3 => [Math.cos(a) * R, f, E - Math.sin(a) * R], a = (i / m) * Math.PI, b = ((i + 1) / m) * Math.PI; face(pave, [q(a, r.ri), q(a, r.ro), q(b, r.ro), q(b, r.ri)], [0, 1, 0]) }
  arc(r.ri, 0, Math.PI, false)
  let from = 0
  for (const q of [...r.chapels].sort((a, b) => a.a - b.a)) { const w = Math.asin((q.half + 0.35) / r.ro); arc(r.ro, from, q.a - w, true); from = q.a + w }
  arc(r.ro, from, Math.PI, true)
  for (let i = 0; i < r.bend; i++) cell(web, along, h, n, (x, z) => { const R = mid - z, a = (i + 0.5) * turn - x / mid; return [Math.cos(a) * R, r.spring + B(x, z), E - Math.sin(a) * R] })
  for (let i = 1; i < r.bend; i++) { const a = i * turn; if (r.chapels.every(q => Math.abs(q.a - a) * r.ro > q.half + 0.4)) facing(a, () => bay(-mid, i % 2 === 0)) }

  // ---- The chapels: a barrel vault, a round end under half a dome, and an altar
  for (const q of r.chapels) facing(q.a, () => {
    const s = p.get('crypt', 'wall'), v = p.get('crypt', 'web'), t = p.get('floor', 'paving'), g = q.floor, H = q.half, sp = g + 1.35, z0 = -q.mouth, zi = z0 - THROAT, z1 = zi - q.long, m = coarse ? 4 : 16, axis = Math.abs(q.a - Math.PI / 2) < 0.01
    s.slabZ(walled([[-H - 0.35, f], [-H, f], [-H, sp], ...archPoints(H, H, sp, m / 2).slice(1, -1), [H, sp], [H, f], [H + 0.35, f], [H + 0.35, top], [-H - 0.35, top]], []), zi, z0, 1)
    p.get('crypt', 'dressed').box([-H, f, zi], [H, g, z0]); face(t, [[-H, g, zi], [H, g, zi], [H, g, z1], [-H, g, z1]], [0, 1, 0])
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI, b = ((i + 1) / m) * Math.PI; face(t, [[0, g, z1], [Math.cos(a) * H, g, z1 - Math.sin(a) * H], [Math.cos(b) * H, g, z1 - Math.sin(b) * H], [0, g, z1]], [0, 1, 0]) }
    for (const k of [1, -1]) face(s, [[k * H, g, zi], [k * H, g, z1], [k * H, sp, z1], [k * H, sp, zi]], [-k, 0, 0])
    v.surface(m, 1, (u, w) => [Math.cos(u * Math.PI) * H, sp + Math.sin(u * Math.PI) * H, zi + (z1 - zi) * w], (u, w) => [u * Math.PI * H, w * q.long], false)
    s.surface(m, 1, (u, w) => [Math.cos(u * Math.PI) * H, g + (sp - g) * w, z1 - Math.sin(u * Math.PI) * H], (u, w) => [u * Math.PI * H, w * (sp - g)], true)
    v.surface(m, coarse ? 3 : 8, (u, w) => { const a = u * Math.PI, e = w * Math.PI * 0.4995; return [Math.cos(a) * Math.cos(e) * H, sp + Math.sin(e) * H, z1 - Math.sin(a) * Math.cos(e) * H] }, (u, w) => [u * Math.PI * H, w * H * 1.57], true)
    const zA = z1 - H * 0.3; p.get('crypt', 'dressed').box([-0.95, g, zA - 0.5], [0.95, g + 0.13, zA + 0.62]); table(y, 0, g + 0.13, zA, 0.7)
    if (axis) casket(y, 0, g + 1.19, zA - 0.12, 0.9)
    if (coarse) return
    // A string of stone where the vault begins, carried round the end.
    const line = p.get('crypt', 'dressed'); for (const k of [1, -1]) line.box([Math.min(k * H, k * (H - 0.07)), sp - 0.09, z1], [Math.max(k * H, k * (H - 0.07)), sp, zi])
    line.sweep(Array.from({ length: 25 }, (_, i): Vec3 => { const a = (i / 24) * Math.PI; return [Math.cos(a) * (H - 0.03), sp - 0.045, z1 - Math.sin(a) * (H - 0.03)] }), [0, -1, 0], ribProfile(0.09, 0.07, 'chamfer'))
  })
}
