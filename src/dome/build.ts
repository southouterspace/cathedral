import * as THREE from 'three'
import type { Place } from '../build/church'
import { pinnacle, type Yard } from '../build/front'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { addWindow, Pieces, shaft } from '../build/pieces'
import { archPoints, opening, poly, ribProfile, rollProfile, type TraceryPlan } from '../build/shapes'
import { cutOf, ribOf } from '../masonry/stones'
import { archY, m, type BayDesign } from '../model/params'
import { pendentive, reach, type Dome } from './dome'

const TAU = Math.PI * 2
const round = (r: number, a: number, y: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r]
/** A band that runs round the dome: half width and height from point to point. Going up it faces outwards, and going down inwards. */
export function band(b: MeshBuilder, pts: P2[], sides: number, coarse = false) {
  if (!sides) return b.lathe(pts, 0, 0, coarse ? 24 : 96)
  const half = Math.PI / sides, c = Math.cos(half)
  for (let k = 0; k < sides; k++) {
    const a0 = k * 2 * half - half, a1 = a0 + 2 * half; let run = 0
    for (let i = 0; i < pts.length - 1; i++) {
      const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-5) continue
      const w0 = r0 * Math.tan(half), w1 = r1 * Math.tan(half), flat = Math.abs(y1 - y0) < len * 0.3, lo = flat ? run : y0, hi = flat ? run + len : y1
      b.quad(round(r0 / c, a0, y0), round(r1 / c, a0, y1), round(r1 / c, a1, y1), round(r0 / c, a1, y0), [[w0, lo], [w1, hi], [-w1, hi], [-w0, lo]]); run += len
    }
  }
}
/** A moulding that stands out from a wall: outwards, or into the room. */
const cornice = (b: MeshBuilder, sides: number, r: number, y: number, tall: number, out: number, inside = false, coarse = false) => {
  const p: P2[] = [[0, 0], [0.18, 0.1], [0.22, 0.3], [0.5, 0.42], [0.72, 0.62], [0.95, 0.72], [1, 0.78], [1, 1], [0, 1.05]], pts = (coarse ? [p[0], p[6], p[7], p[8]] : p).map(([x, h]): P2 => [inside ? r - x * out : r + x * out, y + h * tall])
  band(b, inside ? pts.reverse() : pts, sides, coarse)
}
/** A rib along a path, standing towards `to`. */
function rib(b: MeshBuilder, path: Vec3[], side: Vec3, profile: P2[], to: Vec3) {
  const k = path.length >> 1, p = path[k], q = path[k - 1], t = [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
  const out = [t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]], way = out[0] * (to[0] - p[0]) + out[1] * (to[1] - p[1]) + out[2] * (to[2] - p[2])
  b.sweep(path, way < 0 ? [-side[0], -side[1], -side[2]] : side, profile)
}
/** A flat face turned to look towards a point. */
function look(b: MeshBuilder, q: [Vec3, Vec3, Vec3, Vec3], to: Vec3, uv?: [P2, P2, P2, P2]) {
  const [a, c, e] = q, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  if (n[0] * (to[0] - a[0]) + n[1] * (to[1] - a[1]) + n[2] * (to[2] - a[2]) >= 0) b.quad(...q, uv); else b.quad(q[3], q[2], q[1], q[0], uv && [uv[3], uv[2], uv[1], uv[0]])
}

/** One of the parts that stand round the drum: where each copy goes. */
export const sidesOf = (D: Dome): Place[] => Array.from({ length: D.faces }, (_, i) => ({ x: 0, z: 0, turn: (i * TAU) / D.faces, id: `dome, side ${i + 1}`, pane: i }))

/** Lays flat work round the drum: x runs out from the middle and z along the wall. Walls with sides are mitred, and round ones bent. */
function bent(p: Pieces, D: Pick<Dome, 'sides' | 'R'>, work: (q: Pieces) => void) {
  const q = new Pieces(), { R } = D; work(q)
  for (const { part, finish, pane, turn, b } of q.map.values()) {
    if (!b.idx.length) continue
    if (!D.sides) b.refine((a, c) => Math.abs(a[2] - c[2]) > Math.max(0.5, R * 0.09))
    const g = b.build(), to = (x: number, y: number, z: number): Vec3 => (D.sides ? [x, y, (z * x) / R] : round(x, z / R, y))
    const P = g.attributes.position, N = g.attributes.normal
    for (let i = 0; i < P.count; i++) {
      const z = P.getZ(i), n: Vec3 = [N.getX(i), N.getY(i), N.getZ(i)]
      if (!D.sides) { const c = Math.cos(z / R), s = Math.sin(z / R); N.setXYZ(i, n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c) }
      P.setXYZ(i, ...to(P.getX(i), P.getY(i), z))
    }
    p.get(part, finish, pane, turn).addGeometry(g, (x, y, z) => [x, y, z], (x, y, z) => [x, y, z])
  }
}

/** One side of the drum, with the dark storey below it: arches on shafts inside, windows, and what stands between them outside. */
export function side({ d, l, p, coarse }: Yard) {
  const D = l.dome!, { R, wall, sides, faces, per, ring, shelf, spring } = D, h = sides ? R * Math.tan(Math.PI / sides) : (Math.PI * R) / faces
  bent(p, D, q => {
    const stone = q.get('dome', 'dressed'), face = q.get('dome', 'wall'), plain = (x: number, y0: number, y1: number, b = face) => b.quad([x, y0, -h], [x, y0, h], [x, y1, h], [x, y1, -h], [[-h, y0], [h, y0], [h, y1], [-h, y1]])
    // ---- The dark storey, behind the roofs of the arms
    const arches = coarse ? 0 : Math.round(d.domeArches / faces), tiers = Math.max(1, Math.round(d.domeTiers)), y0 = ring + 0.3, tall = (shelf - y0) / tiers
    if (!arches) plain(R, ring - 0.3, shelf + 0.1)
    else plain(R, ring - 0.3, y0 - 0.2)
    if (arches) for (let t = 0; t < tiers; t++) {
      const foot = y0 + t * tall, head = foot + tall, step = h / arches, r = Math.min(0.13, step * 0.16), half = step - r * 1.3, up = Math.min(half * 1.5, tall * 0.4), sp = head - 0.3 - up, deep = Math.min(0.42, wall * 0.5), base = foot + 0.3
      const shape = poly(new THREE.Shape(), [[-h, foot - (t ? 0 : 0.25)], [h, foot - (t ? 0 : 0.25)], [h, head + 0.1], [-h, head + 0.1]])
      for (let i = 0; i < arches; i++) shape.holes.push(poly(new THREE.Path(), opening(half, base, sp, up, 10, -h + (2 * i + 1) * step)))
      face.slab(shape, R, R + deep, 0, 1); plain(R + deep, base - 0.1, head)
      for (let i = 0; i < arches; i++) {
        const c = -h + (2 * i + 1) * step
        stone.sweep([[R - 0.02, sp, c - half], ...archPoints(half, up, sp, 10, c).map(([s, y]): Vec3 => [R - 0.02, y, s]), [R - 0.02, sp, c + half]], [1, 0, 0], rollProfile(Math.min(0.09, r), 6))
        shaft(stone, r * 0.8, base, sp + 0.05, R + r * 0.7, c + step, { seg: 8, leaves: 5, carving: d })
      }
      if (t) stone.sweep([[R, foot, -h], [R, foot, h]], [0, 1, 0], [[-0.1, 0], [-0.08, 0.14], [0.06, 0.18], [0.1, 0]].map(([a, b]): P2 => [a * d.stringSize, b * d.stringSize]))
    }
    // ---- The drum
    const w = D.window, out = R + wall, room = h / per, shape = poly(new THREE.Shape(), [[-h, shelf - 0.05], [h, shelf - 0.05], [h, spring + 0.05], [-h, spring + 0.05]])
    if (w) for (let i = 0; i < per; i++) {
      const c = -h + (2 * i + 1) * room, r = w.petals ? w.half : 0
      shape.holes.push(poly(new THREE.Path(), r ? Array.from({ length: 24 }, (_, k): P2 => [c + Math.cos((k / 24) * TAU) * (r + 0.02), w.spring + Math.sin((k / 24) * TAU) * (r + 0.02)]) : opening(w.half + 0.02, w.sill, w.spring, w.rise + 0.02, 12, c)))
      const at = new THREE.Matrix4().makeTranslation(0, 0, c)
      q.from(at, () => (r ? eye(q, w, R + wall * 0.55, d, coarse) : addWindow(q, w, R + wall * 0.55, R, { pane: 'drum', part: 'dome', bar: d.barRoll, coarse })))
    }
    face.slab(shape, R, out, 0, 1)
    if (coarse) return
    if (w && !w.petals) for (let i = 0; i < per; i++) { const c = -h + (2 * i + 1) * room; stone.sweep([[out, w.sill, c - w.half], ...archPoints(w.half, w.rise, w.spring, 12, c).map(([s, y]): Vec3 => [out, y, s]), [out, w.sill, c + w.half]], [1, 0, 0], rollProfile(0.07, 6)) }
    const lo = shelf + 0.25, hi = spring - 0.1, r = Math.min(0.3, room * 0.13, (hi - lo) * 0.055)
    for (let i = 0; i < per; i++) {
      const c = -h + (2 * i + 2) * room
      if (d.domeOrder === 'shafts') shaft(stone, Math.min(0.17, r), lo, hi, out + 0.06, c, { seg: 10, carving: d, rings: [(lo + hi) / 2] })
      if (d.domeOrder === 'pilasters') { const k = Math.min(0.45, room * 0.2); stone.box([out - 0.05, lo, c - k], [out + 0.16, hi, c + k]); stone.box([out - 0.05, lo, c - k - 0.06], [out + 0.22, lo + 0.3, c + k + 0.06]); stone.box([out - 0.05, hi - 0.32, c - k - 0.07], [out + 0.24, hi, c + k + 0.07]) }
      if (d.domeOrder === 'columns') {
        const x = out + r * 1.7, k = r * 1.45; for (const s of [-1, 1]) shaft(stone, r, lo + 0.25, hi - 0.35, x, c + s * k, { seg: 14, base: r * 0.9, cap: r * 2, leaves: 7, carving: d })
        stone.box([out - 0.05, lo - 0.25, c - k - r * 1.6], [x + r * 1.6, lo + 0.25, c + k + r * 1.6]); stone.box([out - 0.05, hi - 0.35, c - k - r * 1.6], [x + r * 1.6, hi + 0.25, c + k + r * 1.6])
      }
    }
  })
}
/** A round window: its net, its mouldings and its glass. */
function eye(p: Pieces, t: TraceryPlan, x: number, d: BayDesign, coarse: boolean) {
  const r = t.half, circle = (q: number, n = 28): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * q, t.spring + Math.sin((i / n) * TAU) * q]), stone = p.get('dome', 'dressed'), net = poly(new THREE.Shape(), circle(r + 0.03))
  for (const h of t.holes) net.holes.push(poly(new THREE.Path(), h))
  stone.slab(net, x - 0.1, x + 0.1, 0.03, 1)
  if (!coarse) { for (const q of t.rims) stone.sweep(q.path.map(([s, y]) => [x - 0.1, y, s]), [1, 0, 0], rollProfile(0.04 * d.barRoll, 5), q.closed); for (const at of [domeFace(x), x + 0.2]) stone.sweep(circle(r).map(([s, y]) => [at, y, s]), [1, 0, 0], rollProfile(0.08, 6), true) }
  const geo = new THREE.ShapeGeometry(poly(new THREE.Shape(), circle(r)), 1), u = geo.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + r) / (2 * r), (u.getY(i) - t.sill) / (2 * r))
  p.get('dome', 'glass', 'drum').addGeometry(geo, (a, b) => [x, b, a], () => [-1, 0, 0])
}
const domeFace = (x: number) => x - 0.2

/** All of the dome that is made once: the triangles that carry it, its square foot, both shells, the lantern and the corner spirelets. */
export function dome({ d, l, p, coarse }: Yard) {
  const g = l.g, D = l.dome!, { R, S, wall, sides, ring, shelf, spring, eye, crown, faces } = D
  const cut = p.get('dome', cutOf(d)), web = p.get('dome', 'web'), lead = p.get('dome', 'lead'), stone = p.get('dome', 'dressed')
  // ---- From the square to the ring
  const bow = (v: number) => Math.sin(v * (Math.PI / 2))
  for (let k = 0; k < 4; k++) {
    p.from(new THREE.Matrix4().makeRotationY((k * Math.PI) / 2), () => {
      const b = p.get('dome', 'web'), nu = coarse ? 4 : 20, nv = coarse ? 5 : 18
      b.surface(nu, nv, (u, v) => { const q = pendentive(g, D, bow(v)), [x, z] = q.at(u); return [x, q.y, z] }, (u, v) => { const q = pendentive(g, D, bow(v)); return [(u - 0.5) * 2 * (g.a * 1.5 - q.w), q.y] }, false)
      // The arch is as thick as the wall, and shows its underside between its ribs and the stone that leans in.
      for (const s of [1, -1]) b.surface(1, nv, (u, v) => { const q = pendentive(g, D, bow(v)); return [g.a + (q.p - g.a) * u, q.y, s * q.w] }, (u, v) => [u * g.tw * 0.5, pendentive(g, D, bow(v)).y], s < 0)
      // ---- The square of stone that the roofs of the arms die into
      const wallOf = p.get('dome', 'wall'), low = (z: number) => (Math.abs(z) < g.a ? g.spring + archY(g.a, g.vaultRise, z) + g.web + 0.03 : g.spring + 0.3)
      wallOf.surface(coarse ? 8 : 24, 1, (u, v) => { const z = (1 - 2 * u) * S, y0 = Math.min(low(z), shelf - 1); return [S, y0 + (shelf + 0.02 - y0) * v, z] }, (u, v) => { const z = (1 - 2 * u) * S, y0 = Math.min(low(z), shelf - 1); return [-z, y0 + (shelf - y0) * v] }, false)
    })
  }
  cornice(stone, sides, R, ring - 0.22, 0.5, Math.min(0.5, R * 0.06), true, coarse); cornice(stone, sides, R, shelf - 0.15, 0.4, 0.24, true, coarse); cornice(stone, sides, R, spring - 0.25, 0.45, Math.min(0.42, R * 0.05), true, coarse)
  cornice(stone, 4, S, shelf - 0.35, 0.5, 0.3, false, coarse)
  // A skirt of lead sheds the rain from the foot of the drum to the edge of the square.
  for (let k = 0; k < 8; k++) lead.surface(coarse ? 1 : 4, 1, (u, v) => { const a = (k + u) * (Math.PI / 4), r0 = (R + wall - 0.1) * reach(sides, a), r1 = (S + 0.1) * reach(4, a); return round(r0 + (r1 - r0) * (1 - v), a, shelf + 0.16 + v * 0.4) }, (u, v) => [(k + u) * 2, v * 2], false)
  // ---- The head of the drum
  cornice(stone, sides, R + wall, spring - 0.15, 0.55, d.domeOrder === 'columns' ? 0.75 : 0.4, false, coarse)
  band(D.two ? lead : stone, [[R + wall + 0.3, spring + 0.38], [D.outer[0][0] - 0.05, spring + 0.5]], sides, coarse)
  if (!D.two) band(stone, [[D.outer[0][0], spring], [D.outer[0][0], spring + 0.5]], sides, coarse)

  inside(p, d, D, web, cut, coarse)

  // ---- The outer shell
  const skin = p.get('dome', d.domeCover === 'lead' ? 'lead' : d.domeCover === 'tile' ? 'tile' : 'wall'), line = D.outer, long = [0]; for (let i = 1; i < line.length; i++) long.push(long[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const at = (v: number) => { const x = v * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x)), f = x - i, mix = (a: number, b: number) => a + (b - a) * f; return { r: mix(line[i][0], line[i + 1][0]), y: mix(line[i][1], line[i + 1][1]), s: mix(long[i], long[i + 1]) } }
  const part = sides || 8, each = TAU / part, nv = coarse ? 8 : line.length - 1
  for (let k = 0; k < part; k++) skin.surface(sides ? 1 : coarse ? 2 : 12, nv, (u, v) => { const a = (k - 0.5 + (1 - u)) * each, q = at(v); return round(q.r * reach(sides, a), a, q.y) }, (u, v) => [((k + 1 - u) * each * line[0][0]), at(v).s], false)
  const many = Math.round(d.domeOuterRibs), first = Math.PI / faces
  if (!coarse && many) {
    const b = p.get('dome', d.domeCover === 'lead' ? 'lead' : 'dressed'), w = Math.min(0.32, R * 0.035), prof: P2[] = d.domeCover === 'lead' ? rollProfile(w * 0.75, 6) : [[-w, -0.05], [-w, w * 0.8], [-w * 0.6, w * 1.2], [w * 0.6, w * 1.2], [w, w * 0.8], [w, -0.05]]
    for (let k = 0; k < many; k++) { const a = first + (k * TAU) / many; rib(b, line.filter((_, i) => i % 2 === 0 || i === line.length - 1).filter(([r]) => r > 0.05).map(([r, y]) => round(r * reach(sides, a), a, y)), [-Math.sin(a), 0, Math.cos(a)], prof, round(R * 9, a, crown + R)) }
  }
  const [stop, end] = line[line.length - 1], gold = p.get('dome', 'gold'), cross = (y: number, k: number) => { if (coarse) return; gold.lathe([[0, y - 0.1], [0.3 * k, y + 0.2 * k], [0.3 * k, y + 0.42 * k], [0, y + 0.72 * k]], 0, 0, 14); gold.box([-0.05 * k, y + 0.6 * k, -0.05 * k], [0.05 * k, y + 2.5 * k, 0.05 * k]); gold.box([-0.05 * k, y + 1.7 * k, -0.5 * k], [0.05 * k, y + 1.82 * k, 0.5 * k]) }
  // ---- The way up through the shells, open to the sky or to the lantern
  const L = D.lantern
  if (eye) { const t = L ? L.y + 0.4 : end + 0.15; band(stone, [[eye, t], [eye, crown - 0.02]], 0, coarse); if (!coarse) stone.sweep(Array.from({ length: 36 }, (_, i) => round(eye, (i / 36) * TAU, crown)), [0, 1, 0], rollProfile(Math.min(0.2, eye * 0.14), 8), true); if (!L) band(stone, [[stop + 0.12, end - 0.25], [stop + 0.12, end + 0.1], [stop, end + 0.15], [eye, end + 0.15]], 0, coarse) }
  if (L) lantern(p, d, D, L, coarse, cross)
  else if (!eye) cross(end - 0.15, 1)
  // ---- Spirelets on the corners of the square
  const high = m(d.domePinnacles)
  if (high > 1) { const r = Math.min(1, high * 0.13, Math.max(0.3, (S - (R + wall) / Math.SQRT2) / 2 - 0.1)), c = S - r - 0.05; for (const x of [1, -1]) for (const z of [1, -1]) pinnacle(stone, x * c, z * c, shelf + 0.1, high, r, d.crockets, coarse) }
}

/** What is seen from below: the shell itself, and the ribs, gores, coffers or crossing arches that it is worked with. */
function inside(p: Pieces, d: BayDesign, D: Dome, web: MeshBuilder, cut: MeshBuilder, coarse: boolean) {
  const { R, rise, sides, spring, eye, faces } = D, n = Math.max(3, Math.round(d.domeRibs)), deep = Math.min(m(d.domeRibDepth), R * 0.12), first = Math.PI / faces, kind = coarse && d.domeInside !== 'gores' ? 'smooth' : d.domeInside
  const most = Math.acos(Math.min(1, eye / R)), level = (s: number) => { const q = Math.cos(s * most) * R; return { q, y: spring + archY(R, rise, q) } }
  const spot = (a: number, s: number, off = 0): Vec3 => { const { q, y } = level(s); return round(q * reach(sides, a) + off * (q / R), a, y + off * Math.sin(s * most)) }
  const nv = coarse ? 7 : 24, parts = kind === 'gores' ? n : sides || 8, each = TAU / parts, from = kind === 'gores' ? first : sides ? -each / 2 : 0, arc = (s: number) => spring + s * most * R * (0.5 + 0.5 * (rise / R))
  // Each gore is hollowed out between its edges. It starts flat on the drum, and the hollow dies away towards the top.
  const hollow = (u: number, s: number) => (kind === 'gores' ? deep * (1 - (2 * u - 1) ** 2) * Math.min(1, s * 7) * Math.min(1, (1 - s) * 2.2 + 0.05) : 0)
  const shellAt = (k: number, s0: number, s1: number, nu: number, rows: number) => web.surface(nu, rows, (u, v) => { const s = s0 + (s1 - s0) * v; return spot(from + (k + u) * each, s, hollow(u, s)) }, (u, v) => { const s = s0 + (s1 - s0) * v; return [(k + u) * each * R * Math.max(0.35, Math.cos(s * most)), arc(s)] }, false)
  if (kind !== 'coffers') for (let k = 0; k < parts; k++) shellAt(k, 0, 1, kind === 'gores' ? (coarse ? 3 : 8) : sides ? 1 : coarse ? 3 : 12, nv)
  if (coarse) return
  const path = (a: number, s0 = 0, s1 = 1, steps = 22) => Array.from({ length: steps + 1 }, (_, i) => spot(a, s0 + ((s1 - s0) * i) / steps, -0.01)), to: Vec3 = [0, spring, 0]
  const w = Math.min(0.34, (Math.PI * R) / n * 0.3), stop = eye ? 1 : 0.985
  if (kind === 'ribs') {
    for (let k = 0; k < n; k++) { const a = first + (k * TAU) / n; rib(cut, path(a, 0, stop), [-Math.sin(a), 0, Math.cos(a)], ribOf(d, Math.min(w, deep * 0.7), deep), to) }
    if (!eye) { const y = D.crown; p.get('dome', 'dressed').lathe([[0, y - deep * 1.25], [deep * 0.9, y - deep * 1.1], [deep * 1.3, y - deep * 0.5], [deep * 1.25, y]].reverse() as P2[], 0, 0, 20) }
  }
  if (kind === 'gores') for (let k = 0; k < n; k++) { const a = first + (k * TAU) / n; rib(cut, path(a, 0, stop), [-Math.sin(a), 0, Math.cos(a)], ribProfile(Math.min(0.14, w), 0.16, d.ribShape), to) }
  if (kind === 'star') {
    // Each arch springs between two windows and comes down three eighths of the way round. Together they leave a star open in the middle.
    const over = Math.max(2, Math.round((n * 3) / 8)), prof = ribOf(d, Math.min(w, deep * 0.8), deep)
    for (let k = 0; k < n; k++) {
      const a = first + (k * TAU) / n, c = first + ((k + over) * TAU) / n, A = round(R * reach(sides, a), a, 0), B = round(R * reach(sides, c), c, 0), dx = B[0] - A[0], dz = B[2] - A[2], len = Math.hypot(dx, dz)
      const line = Array.from({ length: 37 }, (_, i): Vec3 => { const t = (1 - Math.cos((i / 36) * Math.PI)) / 2, x = A[0] + dx * t, z = A[2] + dz * t, r = Math.min(R, Math.hypot(x, z) / reach(sides, Math.atan2(z, x))); return [x, spring + archY(R, rise, r) - 0.01, z] })
      rib(cut, line, [-dz / len, 0, dx / len], prof, to)
    }
  }
  if (kind === 'coffers') {
    // Coffers are as tall as they are wide, and shrink as the ring above them is shorter.
    const len = most * R * (0.5 + 0.5 * (rise / R)), rows: [number, number][] = []; let s = 0.05
    while (rows.length < 14) { const q = Math.cos(s * most) * R, tall = ((TAU * q) / n / len) * 0.98; if (q < Math.max(eye + 0.5, R * 0.24) || s + tall > 0.97) break; rows.push([s, s + tall]); s += tall }
    const plate = (s0: number, s1: number) => { for (let k = 0; k < n; k++) web.surface(1, Math.max(1, Math.round((s1 - s0) * 24)), (u, v) => spot(first + (k + u) * (TAU / n), s0 + (s1 - s0) * v), (u, v) => [(k + u) * (TAU / n) * R * 0.7, arc(s0 + (s1 - s0) * v)], false) }
    plate(0, 0.05); plate(s, 1)
    const b = p.get('dome', 'dressed')
    for (const [s0, s1] of rows) for (let k = 0; k < n; k++) {
      const a0 = first + k * (TAU / n), da = TAU / n, corner = (i: number, off: number): Vec3[] => ([[i, i], [1 - i, i], [1 - i, 1 - i], [i, 1 - i]] as const).map(([u, v]) => spot(a0 + u * da, s0 + (s1 - s0) * v, off)), mid = spot(a0 + da / 2, (s0 + s1) / 2, 0)
      const inner: Vec3 = [0, spring, 0], ringOf = (A: Vec3[], B: Vec3[], to: Vec3) => { for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; look(b, [A[e], A[f], B[f], B[e]], to) } }
      ringOf(corner(0, 0), corner(0.11, 0), inner); ringOf(corner(0.11, 0), corner(0.11, deep * 0.5), mid); ringOf(corner(0.11, deep * 0.5), corner(0.2, deep * 0.5), inner); ringOf(corner(0.2, deep * 0.5), corner(0.2, deep), mid)
      const f = corner(0.2, deep); look(web, [f[0], f[1], f[2], f[3]], inner)
    }
  }
}

/** A little eight-sided temple over the eye, with a light in each side, a cap of lead and a cross. */
function lantern(p: Pieces, d: BayDesign, D: Dome, L: NonNullable<Dome['lantern']>, coarse: boolean, cross: (y: number, k: number) => void) {
  const { r, y, h } = L, t = Math.min(0.24, r * 0.16), foot = y + 0.4, head = y + h * 0.56, half = r * Math.tan(Math.PI / 8), stone = p.get('dome', 'dressed'), cap = p.get('dome', 'lead'), w = D.slit!
  band(stone, [[r + t + 0.2, y - Math.max(0.5, r * 0.5)], [r + t + 0.2, foot - 0.05], [r + t, foot + 0.05]], 8, coarse)
  band(stone, [[D.eye || 0.05, foot], [r + 0.02, foot]].reverse() as P2[], 8, coarse)
  for (let k = 0; k < 8; k++) p.from(new THREE.Matrix4().makeRotationY((k * Math.PI) / 4), () => bent(p, { sides: 8, R: r }, q => {
    const shape = poly(new THREE.Shape(), [[-half, foot], [half, foot], [half, head], [-half, head]]); shape.holes.push(poly(new THREE.Path(), opening(w.half + 0.01, w.sill, w.spring, w.rise + 0.01, 8)))
    q.get('dome', 'dressed').slab(shape, r, r + t, 0, 1); addWindow(q, w, r + t * 0.5, r, { pane: 'lantern', part: 'dome', bar: 0.5, coarse: true })
  }))
  cornice(stone, 8, r + t, head - 0.05, Math.min(0.4, h * 0.06), Math.min(0.28, r * 0.2), false, coarse); band(stone, [[0.03, head - 0.1], [r + 0.03, head - 0.1]], 8, coarse)
  if (!coarse) for (let k = 0; k < 8; k++) {
    // A small buttress on each corner leans back against the dome.
    const a = ((k + 0.5) * Math.PI) / 4, c = (r + t) / Math.cos(Math.PI / 8), q = Math.max(0.07, r * 0.09); p.from(new THREE.Matrix4().makeRotationY(a), () => { const b = p.get('dome', 'dressed'); b.frustum([c + q * 1.6, 0], [q * 2.2, q], foot - 0.3, [q * 1.3, q * 0.9], head - 0.15, [c + q * 0.7, 0]); b.frustum([c + q * 0.8, 0], [q * 1.1, q * 1.1], head + 0.15, [0.02, 0.02], head + h * 0.17) })
  }
  const top = y + h, r1 = r + t * 0.6, line: P2[] = [[r1, head + 0.25], [r1 * 0.86, head + (top - head) * 0.22], [r1 * 0.52, head + (top - head) * 0.42], [r1 * 0.22, head + (top - head) * 0.66], [0.07, top]]
  band(cap, line, 8, coarse); cross(top - 0.1, Math.min(1.1, 0.35 + r * 0.25))
}
