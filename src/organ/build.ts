import * as THREE from 'three'
import type { Finish, Piece } from '../build/pieces'
import { MeshBuilder, type P2, type Vec3 } from '../build/mesh'
import { merge, toGeometry, type Ground, type Packed } from '../build/pack'
import { opening, poly } from '../build/shapes'
import { kindOf } from '../build/stone'
import type { BayDesign } from '../model/params'
import type { OrganDesign } from './design'
import type { CaseLayout, Field, FrontPipe, OrganLayout } from './layout'

const FINISHES = ['timber', 'tin', 'gold', 'azure', 'dark', 'linen', 'dressed', 'iron'] as const
type Mine = (typeof FINISHES)[number]
type Shop = Record<Mine, MeshBuilder>
const shop = () => Object.fromEntries(FINISHES.map(f => [f, new MeshBuilder()])) as Shop
/** Everything asked for inside `work` is laid from another place. */
function from(s: Shop, m: THREE.Matrix4, work: () => void) { const all = Object.values(s), was = all[0].at, at = was ? was.clone().multiply(m) : m; for (const b of all) b.at = at; try { work() } finally { for (const b of all) b.at = was } }
const move = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
const BOW = Math.PI * 0.36
/** The circle that a tower's pipes stand on. */
const circle = (f: Field) => { const r = f.bulge / (1 - Math.cos(BOW)); return { r, z: -r * Math.cos(BOW), out: r + Math.max(...f.pipes.map(p => p.r)) + 0.03 } }

/** One pipe of polished tin, facing +z, with its foot on the floor of the case. The lips are beaten flat and may be gilded. */
function pipeOf(s: Shop, p: FrontPipe, sill: number, gilt: boolean, big: boolean) {
  const seg = big ? 20 : 12, y = sill + p.foot, top = y + p.body, t = s.tin, r = p.r
  t.lathe([[r * 0.22, sill], [r * 0.34, sill + r * 0.25], [r, y], [r, top]], 0, 0, seg); t.lathe([[r, top], [r * 0.9, top]], 0, 0, seg); s.dark.lathe([[r * 0.9, top - 0.004], [0, top - 0.004]], 0, 0, seg)
  // The mouth is as wide as a quarter of the way round, and the lip above it rises to a point.
  const a = Math.PI / 4, cut = Math.PI * r * 0.5 * 0.26, lip = r * 2.9, on = (ang: number, h: number, k: number): Vec3 => [Math.sin(ang) * r * k, h, Math.cos(ang) * r * k], m = gilt ? s.gold : s.tin
  s.dark.surface(4, 1, (u, v) => on((u * 2 - 1) * a, y + v * cut, 1.012), (u, v) => [u * r, v * cut])
  const steps = big ? 6 : 3
  m.surface(4, steps, (u, v) => on((u * 2 - 1) * a * Math.sqrt(Math.max(0, 1 - v ** 1.7)), y + cut + v * lip, 1.022 + 0.02 * Math.sin(Math.PI * Math.min(1, v * 1.2))), (u, v) => [u * r, v * lip])
  m.surface(4, 2, (u, v) => on((u * 2 - 1) * a * Math.sqrt(Math.max(0, 1 - v ** 1.7)), y - v * p.foot * 0.42, (1 - v * 0.42) * 1 + 0.02), (u, v) => [u * r, v], true)
  if (big) for (const k of [-1, 1]) t.box([k * Math.sin(a) * r * 1.03 - 0.004, y - cut * 0.3, Math.cos(a) * r], [k * Math.sin(a) * r * 1.03 + 0.004, y + cut * 1.4, Math.cos(a) * r + r * 0.3])
}

/** A scroll of carved leafwork: a stem that winds in on itself, with leaves along its back. */
function scroll(m: MeshBuilder, x: number, y: number, z: number, size: number, hand: 1 | -1, lean = 0, rich = 0.6) {
  const n = 16, path: Vec3[] = [], w = Math.max(0.008, size * 0.09)
  for (let i = 0; i <= n; i++) { const t = i / n, a = lean + hand * (Math.PI * (0.1 + 2.5 * t)), r = size * 0.5 * (1 - t) ** 0.85 + size * 0.05; path.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]) }
  m.sweep(path, [0, 0, 1], hand > 0 ? [[-w * 0.6, 0], [0, -w * 0.7], [w * 0.6, 0]] : [[w * 0.6, 0], [0, -w * 0.7], [-w * 0.6, 0]]); m.sweep(path, [0, 0, 1], [[-w * 0.6, 0], [0, w * 0.7], [w * 0.6, 0]])
  const e = path[n]; m.lathe([[0, e[1] - w], [w * 1.1, e[1]], [0, e[1] + w]], e[0], e[2], 6)
  const leaves = Math.round(2 + rich * 4)
  for (let k = 0; k < leaves; k++) {
    const i = 2 + Math.round((k / leaves) * n * 0.6), p = path[i], q = path[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, ox = (dy / l) * hand, oy = (-dx / l) * hand, len = size * 0.19 * (1 - i / n / 1.3)
    const tip: Vec3 = [p[0] + ox * len + (dx / l) * len * 0.9, p[1] + oy * len + (dy / l) * len * 0.9, z + w * 1.4], mid: Vec3 = [p[0] + ox * len * 0.5, p[1] + oy * len * 0.5, z + w * 0.9]
    for (const [a, b] of [[p, q], [q, p]] as const) m.quad(a, [mid[0] + (b[0] - a[0]) * 0.22, mid[1] + (b[1] - a[1]) * 0.22, mid[2]], tip, [mid[0], mid[1], mid[2] + 0.001])
  }
}

/** A panel with sloping edges, as joiners raise them with a plane. */
function raised(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: number) {
  if (x1 - x0 < t * 2.2 || y1 - y0 < t * 2.2) return
  const a: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], b: Vec3[] = [[x0 + t, y0 + t, z1], [x1 - t, y0 + t, z1], [x1 - t, y1 - t, z1], [x0 + t, y1 - t, z1]]
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(a[i], a[j], b[j], b[i]) }
  m.quad(b[0], b[1], b[2], b[3])
}

/** Moulding of a cornice, as [up, out]. */
const CORNICE = (h: number, out: number): P2[] => [[0, 0], [0, out * 0.25], [h * 0.18, out * 0.3], [h * 0.3, out * 0.22], [h * 0.45, out * 0.4], [h * 0.62, out * 0.82], [h * 0.7, out], [h * 0.92, out], [h, out * 0.9], [h, -0.02]]
const belt = (m: MeshBuilder, x0: number, x1: number, y: number, z: number, depth: number, h: number, out: number) => m.sweep([[x0, y, z - depth], [x0, y, z], [x1, y, z], [x1, y, z - depth]], [0, 1, 0], CORNICE(h, out))

function pinnacle(s: Shop, x: number, y: number, z: number, h: number, w: number) {
  const o = s.timber; o.box([x - w, y, z - w], [x + w, y + h * 0.34, z + w]); o.frustum([x, z], [w * 1.3, w * 1.3], y + h * 0.34, [w * 1.1, w * 1.1], y + h * 0.38); o.frustum([x, z], [w * 0.95, w * 0.95], y + h * 0.38, [w * 0.08, w * 0.08], y + h * 0.94)
  for (const k of [0.5, 0.64, 0.78]) { const q = w * (0.95 - ((k - 0.38) / 0.56) * 0.87); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.gold.lathe([[0, y + h * k - w * 0.2], [w * 0.22, y + h * k], [0, y + h * k + w * 0.26]], x + a * q, z + b * q, 5) }
  s.gold.lathe([[0, y + h * 0.9], [w * 0.34, y + h * 0.95], [w * 0.12, y + h * 0.98], [0, y + h]], x, z, 8)
}

/** The whole front and body of one case, from the floor it stands on. `z` = 0 is the line of the flats. */
function caseOf(s: Shop, o: OrganDesign, c: CaseLayout, small: boolean) {
  const oak = s.timber, k = small ? 0.5 : 1, { carving, gilding, crown } = o.case, leaf = gilding > 0.3 ? s.gold : oak, w = c.waist / 2, half = c.width / 2, D = c.depth, back = -D
  // The lower case, with a place for the player in the middle of the greater one.
  const face = -0.12 * k, desk = small || o.place === 'nest' ? 0 : Math.min(1.05, w * 0.55), high = 2.05
  if (desk) { oak.box([-w, 0, back], [-desk, c.impost, face], true); oak.box([desk, 0, back], [w, c.impost, face], true); oak.box([-desk, high, back], [desk, c.impost, face]); oak.box([-desk, 0, back], [desk, high, face - 1.0], true); console(s, o, desk, face, high) }
  else oak.box([-w, 0, back], [w, c.impost, face])
  belt(oak, -w, w, 0, face, D * 0.9, 0.22 * k, 0.07 * k)
  // Framed panels, each a raised field within a moulding.
  const row = (x0: number, x1: number, y0: number, y1: number) => {
    const n = Math.max(1, Math.round((x1 - x0) / (0.72 * k + 0.1))), dx = (x1 - x0) / n
    for (let i = 0; i < n; i++) {
      const a = x0 + i * dx + 0.07 * k, b = x0 + (i + 1) * dx - 0.07 * k, t = 0.035 * k + 0.008; if (b - a < 0.1 || y1 - y0 < 0.15) continue
      oak.sweep([[a, y0, face], [b, y0, face], [b, y1, face], [a, y1, face]], [0, 0, 1], [[0, -t], [t, -t * 0.5], [t * 0.7, 0.2 * t], [0, t]], true)
      raised(oak, a + t * 2.2, b - t * 2.2, y0 + t * 2.2, y1 - t * 2.2, face, face + 0.03 * k, t)
      if (carving > 0.45 && !small && y1 - y0 > 0.6) { const cx = (a + b) / 2, r = Math.min(b - a, y1 - y0) * 0.3; for (const q of [1, -1] as const) scroll(leaf, cx + q * r * 0.55, (y0 + y1) / 2, face + 0.045, r, q, q > 0 ? 0 : Math.PI, carving) }
    }
  }
  const lower = c.impost * (small ? 0.9 : 0.5)
  for (const [a, b] of desk ? [[-w + 0.06, -desk - 0.06], [desk + 0.06, w - 0.06]] : [[-w + 0.05, w - 0.05]]) { row(a, b, 0.3 * k, lower - 0.05); if (!small) row(a, b, lower + 0.1, c.impost - 0.5) }
  if (desk) row(-desk + 0.02, desk - 0.02, high + 0.1, c.impost - 0.5)

  // The impost, where the case widens to carry the towers.
  const wide = 0.42 * k
  oak.box([-half, c.impost - 0.03, back], [half, c.impost + 0.1 * k, 0.02]); belt(oak, -half, half, c.impost - wide * 0.55, -0.02, D * 0.9, wide * 0.6, 0.1 * k)
  for (const e of [-1, 1]) if (half - w > 0.05) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, at = (t: number) => w + (half - w) * (1 - Math.cos((t * Math.PI) / 2)), y = c.impost - 1.1 * k + i * 0.18 * k, x0 = Math.min(e * at(a), e * w), x1 = Math.max(e * at(b), e * w); oak.box([x0, y, back + 0.1], [x1, y + 0.185 * k, -0.06]) }

  c.fields.forEach((f, i) => {
    const x0 = f.x - f.width / 2, x1 = f.x + f.width / 2, tower = f.kind === 'tower', q = tower ? circle(f) : null, deep = -Math.max(0.2 * k, Math.max(...f.pipes.map(p => p.r)) * 1.3)
    oak.box([x0, c.impost, back], [x1, f.top, tower ? Math.min(deep, q!.z * 0.4) : deep]); s.dark.quad([x0 + 0.02, f.sill, (tower ? Math.min(deep, q!.z * 0.4) : deep) + 0.004], [x1 - 0.02, f.sill, (tower ? Math.min(deep, q!.z * 0.4) : deep) + 0.004], [x1 - 0.02, f.top, (tower ? Math.min(deep, q!.z * 0.4) : deep) + 0.004], [x0 + 0.02, f.top, (tower ? Math.min(deep, q!.z * 0.4) : deep) + 0.004])
    // Stiles between the fields run from the impost to the lower of their two heads.
    const st = 0.055 * k + 0.02
    for (const x of i === 0 ? [x0, x1] : [x1]) { const next = c.fields[i + 1], y = x === x0 ? f.top : Math.max(f.top, next?.top ?? 0); oak.box([x - st, c.impost, back + 0.02], [x + st, y, 0.06 * k]); oak.lathe([[st * 0.7, c.impost + 0.1], [st * 0.7, y]], x, 0.06 * k, 8) }
    if (q) {
      // Turned base and head follow the bow of the pipes. Beneath hangs a carved drop.
      const R = q.out, h = 0.34 * k, t = f.top, y = c.impost
      oak.lathe([[R - 0.02, y - h * 0.5], [R + 0.04 * k, y - h * 0.4], [R + 0.08 * k, y - h * 0.1], [R + 0.03 * k, y + h * 0.1], [R + 0.05 * k, y + h * 0.35], [R, f.sill], [0, f.sill]], f.x, q.z, 40)
      const drop = Math.min(c.impost * 0.5, R * 1.5), lobes = 10, prof: P2[] = [[0, y - h * 0.5 - drop]]
      for (let j = 1; j <= 8; j++) { const v = j / 8; prof.push([R * Math.min(1, 0.12 + 0.9 * v ** 1.5), y - h * 0.5 - drop * (1 - v)]) }
      oak.lathe(prof, f.x, q.z, 40, a => 1 + 0.035 * carving * Math.abs(Math.cos(a * lobes))); leaf.lathe([[0, prof[0][1] - 0.14 * k], [0.05 * k, prof[0][1] - 0.07 * k], [0.03 * k, prof[0][1] + 0.02], [0.06 * k, prof[0][1] + 0.06 * k]], f.x, q.z, 10)
      oak.lathe([[R - 0.05 * k, t - 0.05 * k], [R, t], [R + 0.05 * k, t + 0.08 * k], [R + 0.03 * k, t + 0.13 * k], [R + 0.12 * k, t + 0.26 * k], [R + 0.17 * k, t + 0.3 * k], [R + 0.17 * k, t + 0.38 * k], [0, t + 0.4 * k]], f.x, q.z, 40)
      if (gilding > 0.5) s.gold.lathe([[R + 0.055 * k, t + 0.08 * k], [R + 0.07 * k, t + 0.105 * k], [R + 0.045 * k, t + 0.13 * k]], f.x, q.z, 40)
    } else { oak.box([x0, f.top - 0.02, back], [x1, f.top + 0.1 * k, 0.02]); belt(oak, x0, x1, f.top, 0, D * 0.5, 0.26 * k, 0.1 * k); belt(oak, x0, x1, c.impost + 0.08 * k, 0, 0.1, f.sill - c.impost - 0.08 * k, 0.05 * k) }
    // The front pipes, each turned to look outwards.
    for (const p of f.pipes) from(s, move(p.x, 0, p.z + (q ? 0 : 0.0), q ? Math.atan2(p.x - f.x, p.z - q.z) : 0), () => pipeOf(s, p, f.sill, gilding > 0.12, p.r > 0.035))
    // Carved shades hide the tops of the pipes, and fill what is left under the head.
    if (carving > 0.04) {
      const tops = f.pipes.map(p => ({ x: p.x, z: p.z, r: p.r, y: f.sill + p.foot + p.body }))
      if (q) for (const p of tops) from(s, move(p.x, 0, p.z, Math.atan2(p.x - f.x, p.z - q.z)), () => {
        const size = p.r * 2.5; let y = f.top + p.r * 0.1, hand: 1 | -1 = p.x < f.x ? 1 : -1
        for (let j = 0; j < 7 && (j === 0 || y - size * 0.75 > p.y); j++) { const z = size * Math.max(0.45, 1 - j * 0.07); scroll(leaf, 0, y - z * 0.5, p.r * 0.55, z, hand, hand > 0 ? Math.PI * 0.5 : Math.PI * 0.5, carving); y -= z * 0.86; hand = -hand as 1 | -1 }
      })
      else {
        // One great scroll fills the corner that the falling pipes leave, and smaller ones run off along the head.
        const from0 = tops[0].y < tops.at(-1)!.y, floor = (x: number) => { const t = tops.reduce((m, p) => (Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m)); return t.y }, dir = from0 ? 1 : -1, end = from0 ? x1 : x0, z = tops[0].r * 0.7 + 0.02
        let x = from0 ? x0 + 0.02 : x1 - 0.02, hand: 1 | -1 = from0 ? 1 : -1
        for (let j = 0; j < 14 && (end - x) * dir > 0.05 * k; j++) {
          let size = 0.05 * k; while (size < f.width * 0.6 && f.top - size * 1.02 > Math.max(floor(x + dir * size * 0.75), floor(x + dir * size * 0.95) - size * 0.3) - size * 0.12 && (end - x) * dir > size) size *= 1.06
          size = Math.max(size, 0.09 * k); const cx = x + dir * size * 0.5
          scroll(leaf, cx, f.top - size * 0.52, z, size, hand, from0 ? Math.PI : 0, carving)
          // What is left under it is filled with others.
          let y = f.top - size * 1.02; for (let i2 = 0; i2 < 5; i2++) { const room = y - floor(cx), n = Math.min(size * 0.62, room); if (n < 0.1 * k) break; scroll(leaf, cx - dir * (size - n) * 0.42, y - n * 0.45, z, n, -hand as 1 | -1, from0 ? Math.PI * 0.8 : Math.PI * 0.2, carving); if (size - n > n * 0.5) scroll(leaf, cx + dir * size * 0.3, y - n * 0.18, z, n * 0.5, hand, Math.PI / 2, carving); y -= n * 0.92 }
          x += dir * size * 0.94; hand = -hand as 1 | -1
        }
      }
    }
    crownOf(s, crown, f, q, k, back, carving, leaf, c)
  })
  // Ears of leafwork at either side.
  if (carving > 0.5 && !o.case.wings) for (const e of [-1, 1] as const) { const f = c.fields[e < 0 ? 0 : c.fields.length - 1], n = 4; for (let j = 0; j < n; j++) { const z = (0.62 - j * 0.09) * (small ? 0.42 : 1); scroll(leaf, e * (half + z * 0.42), f.sill + 0.5 * k + j * (f.top - f.sill) * 0.2, -0.05, z, j % 2 ? 1 : -1, e < 0 ? Math.PI : 0, carving) } }
  // Painted shutters, standing open. Blue within a gilded edge, sown with stars.
  if (o.case.wings) {
    const f = c.fields[0], tall = f.top - c.impost + 0.2, wd = Math.min(half * 0.62, 2.6)
    for (const e of [-1, 1] as const) from(s, move(e * (half + 0.03), c.impost, 0.02, e < 0 ? Math.PI * 0.68 : Math.PI * 0.32).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0)), () => {
      // Here x runs outwards from the hinge, and the painted face looks into the nave.
      const inward = e < 0 ? 1 : -1, z0 = -0.03, z1 = 0.03
      oak.box([0, 0, z0], [wd, tall, z1])
      const zf = inward * -0.034, a: Vec3 = [0.09, 0.09, zf], b: Vec3 = [wd - 0.09, 0.09, zf], c2: Vec3 = [wd - 0.09, tall - 0.09, zf], d: Vec3 = [0.09, tall - 0.09, zf]
      for (const side of [1, -1]) { const z = side * 0.034, P = [a, b, c2, d].map(p => [p[0], p[1], z] as Vec3); if (side > 0) s.azure.quad(P[0], P[1], P[2], P[3]); else s.azure.quad(P[1], P[0], P[3], P[2]) }
      for (const side of [1, -1]) { const nx = Math.max(2, Math.round(wd / 0.42)), ny = Math.max(3, Math.round(tall / 0.42)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = 0.09 + ((i + 0.5 + (j % 2 ? 0.25 : -0.25)) / nx) * (wd - 0.18), y = 0.09 + ((j + 0.5) / ny) * (tall - 0.18), r = 0.045; for (let t = 0; t < 3; t++) { const g = (t * Math.PI) / 3, cx = Math.cos(g) * r, cy = Math.sin(g) * r, tx = -Math.sin(g) * r * 0.2, ty = Math.cos(g) * r * 0.2, z = side * 0.037, Q: Vec3[] = [[x - cx, y - cy, z], [x + tx, y + ty, z], [x + cx, y + cy, z], [x - tx, y - ty, z]]; if (side > 0) s.gold.quad(Q[3], Q[2], Q[1], Q[0]); else s.gold.quad(Q[0], Q[1], Q[2], Q[3]) } } }
      for (const [p, q] of [[[0.05, 0.05], [wd - 0.05, 0.09]], [[0.05, tall - 0.09], [wd - 0.05, tall - 0.05]], [[0.05, 0.05], [0.09, tall - 0.05]], [[wd - 0.09, 0.05], [wd - 0.05, tall - 0.05]]] as [P2, P2][]) s.gold.box([p[0], p[1], -0.042], [q[0], q[1], 0.042])
    })
  }
}

function crownOf(s: Shop, crown: OrganDesign['case']['crown'], f: Field, q: ReturnType<typeof circle> | null, k: number, back: number, carving: number, leaf: MeshBuilder, c: CaseLayout) {
  const y = f.top + (q ? 0.4 : 0.26) * k, x0 = f.x - f.width / 2, x1 = f.x + f.width / 2, oak = s.timber, tall = Math.max(0.5 * k, c.crowned - c.height + 0.35)
  if (crown === 'pinnacles') {
    if (q) { pinnacle(s, f.x, y, q.z + q.out * 0.35, tall * (f.role === 'flat' ? 0.7 : 1.05), 0.13 * k); for (const e of [-1, 1]) pinnacle(s, f.x + e * f.width * 0.4, y, -0.06, tall * 0.72, 0.085 * k) }
    else { const n = Math.max(2, Math.round(f.width / (0.34 * k + 0.06))); for (let i = 0; i < n; i++) { const a = x0 + ((i + 0.5) / n) * f.width, w = f.width / n; oak.quad([a - w * 0.3, y, 0.06], [a + w * 0.3, y, 0.06], [a + 0.008, y + w * 0.8, 0.03], [a - 0.008, y + w * 0.8, 0.03]); oak.quad([a + w * 0.3, y, 0.02], [a - w * 0.3, y, 0.02], [a - 0.008, y + w * 0.8, 0.0], [a + 0.008, y + w * 0.8, 0.0]); s.gold.lathe([[0, y + w * 0.72], [w * 0.09, y + w * 0.82], [0, y + w * 0.98]], a, 0.02, 6) } }
  } else if (crown === 'pediment') {
    if (q && f.role !== 'inner') {
      const z = q.z + q.out * 0.6; for (const e of [-1, 1] as const) { const n = q.out * 0.72; scroll(leaf, f.x + e * n * 0.72, y + n * 0.44, z, n, e > 0 ? 1 : -1, e > 0 ? Math.PI * 1.35 : -Math.PI * 0.35, carving) }
      leaf.lathe([[0.02, y], [0.11 * k, y + 0.05 * k], [0.05 * k, y + 0.12 * k], [0.17 * k, y + 0.34 * k], [0.18 * k, y + 0.46 * k], [0.08 * k, y + 0.56 * k], [0.12 * k, y + 0.61 * k], [0.05 * k, y + 0.74 * k], [0.09 * k, y + 0.84 * k], [0, y + 1.12 * k]], f.x, z, 16)
    } else if (!q) for (const e of [1, -1] as const) scroll(leaf, f.x + e * f.width * 0.24, y + f.width * 0.13, 0.02, f.width * 0.3, e, e > 0 ? 0 : Math.PI, carving)
    else leaf.lathe([[0.05 * k, y], [0.13 * k, y + 0.1 * k], [0.05 * k, y + 0.3 * k], [0, y + 0.42 * k]], f.x, q.z + q.out * 0.5, 12)
  } else {
    if (q) {
      // A little dome on open columns, such as French cases carry.
      const R = q.out * 0.92, h = tall * 0.42, z = q.z; oak.lathe([[R, y], [R, y + 0.06 * k], [R * 0.86, y + 0.1 * k]], f.x, z, 24)
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; oak.lathe([[0.035 * k, y], [0.026 * k, y + h]], f.x + Math.cos(a) * R * 0.76, z + Math.sin(a) * R * 0.76, 6) }
      const d: P2[] = [[R * 0.7, y + h], [R * 0.98, y + h + 0.04 * k], [R * 0.98, y + h + 0.1 * k]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.46; d.push([R * 0.86 * Math.cos(a), y + h + 0.1 * k + R * 0.9 * Math.sin(a)]) }
      oak.lathe(d, f.x, z, 32, a => 1 + 0.02 * Math.abs(Math.cos(a * 4))); const t = d.at(-1)![1]; s.gold.lathe([[R * 0.1, t - 0.02], [R * 0.16, t + 0.05 * k], [0.03 * k, t + 0.12 * k], [0.06 * k, t + 0.2 * k], [0, t + 0.42 * k]], f.x, z, 12)
    } else for (const e of [1, -1] as const) scroll(leaf, f.x + e * f.width * 0.22, y + f.width * 0.14, 0.02, f.width * 0.32, e, e > 0 ? 0.4 : Math.PI - 0.4, carving)
  }
  void back; void x1
}

/** Keyboards, stops, pedals and a bench. One keyboard is shown for each that the organ has. */
function console(s: Shop, o: OrganDesign, w: number, face: number, high: number) {
  const manuals = o.divisions.filter(d => d.id !== 'pedal').length, z = face - 0.42, deep = 0.13, oak = s.timber
  for (let i = 0; i < manuals; i++) {
    const y = 0.76 + i * 0.075, z1 = z - i * 0.105 + 0.2, half = 0.4
    oak.box([-half - 0.05, y - 0.05, z1 - deep - 0.05], [half + 0.05, y - 0.015, z1]); s.linen.box([-half, y - 0.015, z1 - deep], [half, y + 0.006, z1 - 0.006])
    for (let q = 0; q < 35; q++) if (![2, 6].includes(q % 7)) { const x = -half + ((q + 1) / 35) * half * 2; s.dark.box([x - 0.006, y + 0.006, z1 - deep], [x + 0.006, y + 0.016, z1 - 0.05]) }
    for (const e of [-1, 1]) oak.box([e * (half + 0.03) - 0.02, y - 0.05, z1 - deep - 0.05], [e * (half + 0.03) + 0.02, y + 0.03, z1])
  }
  oak.box([-0.5, 0, z - 0.2], [0.5, 0.68, z - 0.02], true); oak.quad([-0.42, 1.2 + manuals * 0.06, z - 0.32], [0.42, 1.2 + manuals * 0.06, z - 0.32], [0.42, 1.56 + manuals * 0.06, z - 0.44], [-0.42, 1.56 + manuals * 0.06, z - 0.44])
  const stops = o.divisions.reduce((n, d) => n + d.stops.length, 0), each = Math.ceil(stops / 2), cols = Math.min(4, Math.max(1, Math.floor((w - 0.5) / 0.11))), rows = Math.ceil(each / cols)
  for (const e of [-1, 1]) for (let i = 0; i < each; i++) { const x = e * (0.56 + (i % cols) * 0.11), y = 0.82 + (Math.floor(i / cols) / Math.max(1, rows)) * Math.min(1.05, rows * 0.12), at = face - 0.99; oak.box([x - 0.012, y - 0.012, at], [x + 0.012, y + 0.012, at + 0.12]); s.gold.box([x - 0.024, y - 0.024, at + 0.12], [x + 0.024, y + 0.024, at + 0.15]) }
  for (let q = 0; q < 17; q++) { const x = -0.5 + (q / 16) * 1; oak.box([x - 0.014, 0.09, z - 0.02], [x + 0.014, 0.12, z + 0.62]) }
  oak.box([-0.62, 0.5, z + 0.36], [0.62, 0.55, z + 0.68]); for (const e of [-1, 1]) oak.box([e * 0.58 - 0.03, 0, z + 0.38], [e * 0.58 + 0.03, 0.5, z + 0.66], true)
  void high
}

/** The stone gallery at the west end: three arches, a slab, and a pierced breastwork with room for the case behind the player. */
function galleryOf(s: Shop, l: OrganLayout, coarse = false) {
  const g = l.gallery!, st = s.dressed, back = -0.6 - l.main.depth, edge = back + g.deep, floor = -g.thick, foot = floor - g.under, W = g.x1, posts = postsOf(l)
  st.box([g.x0, floor, back - 0.3], [g.x1, 0, edge])
  st.sweep([[g.x0, floor + 0.04, edge], [g.x1, floor + 0.04, edge]], [0, 1, 0], [[-0.12, 0], [-0.06, 0.06], [0.05, 0.08], [0.12, 0.17], [0.3, 0.2], [0.4, 0.2], [0.46, 0.1], [0.5, 0]])
  // The arches stand in the plane of the front edge.
  const wall = new THREE.Shape(); poly(wall, [[g.x0, foot + g.under * 0.35], [g.x1, foot + g.under * 0.35], [g.x1, floor + 0.02], [g.x0, floor + 0.02]] as P2[])
  const xs = [-W, ...posts.map(p => p.x), W], face = edge - 0.12, thick = 0.62
  for (let i = 0; i < 3; i++) {
    const a = xs[i] + (i ? 0.3 : 0.16), b = xs[i + 1] - (i < 2 ? 0.3 : 0.16), half = (b - a) / 2, rise = Math.min(half * 1.15, g.under * 0.5), spring = floor - 0.35 - rise, out = opening(half, foot + g.under * 0.35 + 0.001, spring, rise, coarse ? 6 : 16).map(([x, y]) => [x + (a + b) / 2, y] as P2)
    wall.holes.push(poly(new THREE.Path(), out))
    if (!coarse) for (const e of [0, 0.12]) st.sweep(out.filter(p => p[1] > spring - 0.3).map(([x, y]) => [x, y, face - e * 0.4] as Vec3), [0, 0, 1], [[0.09 - e * 0.4, 0], [0.05, 0.06], [0, 0.085], [-0.05, 0.06], [-0.09 + e * 0.4, 0]])
  }
  st.slabZ(wall, face - thick, face, 4)
  const low = foot, up = foot + g.under * 0.35 + 0.02, r = 0.3
  for (const x of xs) { const e = Math.abs(x) === W ? 0.16 : r, cz = face - thick / 2; st.lathe([[e * 1.5, low], [e * 1.5, low + 0.2], [e * 1.35, low + 0.26], [e * 1.38, low + 0.34], [e * 1.1, low + 0.44], [e, low + 0.5], [e, up - 0.42], [e * 1.12, up - 0.38], [e * 1.02, up - 0.33], [e * 1.2, up - 0.16], [e * 1.45, up - 0.08], [e * 1.45, up]], x, cz, 20) }
  // Ribs across the underside, from the wall to the arches.
  if (!coarse) for (const x of posts) st.box([x.x - 0.14, floor - 0.32, back - 0.3], [x.x + 0.14, floor, face - thick])
  // The breastwork, pierced with little arches.
  const gap = l.back ? l.back.width / 2 + 0.12 : 0, h = 1.02
  for (const [a, b] of gap ? [[g.x0, -gap], [gap, g.x1]] : [[g.x0, g.x1]]) breast(st, a, b, edge - 0.02, h)
}
function breast(st: MeshBuilder, a: number, b: number, z: number, h: number) {
  const n = Math.max(1, Math.round((b - a) / 0.42)), w = (b - a) / n, shape = new THREE.Shape(); poly(shape, [[a, 0], [b, 0], [b, h - 0.12], [a, h - 0.12]] as P2[])
  for (let i = 0; i < n; i++) shape.holes.push(poly(new THREE.Path(), opening(w * 0.36, 0.14, h * 0.5, w * 0.42, 6).map(([x, y]) => [x + a + (i + 0.5) * w, y] as P2)))
  st.slabZ(shape, z - 0.16, z, 3); st.sweep([[a, h - 0.12, z - 0.08], [b, h - 0.12, z - 0.08]], [0, 1, 0], [[0, 0.06], [0.03, 0.13], [0.1, 0.15], [0.15, 0.1], [0.15, -0.14], [0.03, -0.18], [0, -0.1]])
}
/** Columns under the gallery, in the frame of the case. The middle arch is the widest, for processions. */
function postsOf(l: OrganLayout) { const g = l.gallery; if (!g || !l.rose) return []; const z = -0.6 - l.main.depth + g.deep - 0.43; return [-1, 1].map(e => ({ x: e * g.x1 * 0.44, z })) }

export interface BuiltOrgan { shop: Shop; layout: OrganLayout }
export function buildOrgan(o: OrganDesign, l: OrganLayout): BuiltOrgan {
  const s = shop(), at = move(l.at.x, l.at.y, l.at.z, l.turn)
  from(s, at, () => {
    caseOf(s, o, l.main, false)
    if (l.rose && l.gallery) {
      galleryOf(s, l)
      if (l.back) { const z = -0.6 - l.main.depth + l.gallery.deep + 0.62, b = l.back; from(s, move(0, -0.3, z), () => { caseOf(s, { ...o, case: { ...o.case, wings: false } }, b, true); drop(s.timber, b.waist / 2, b.depth, 0, 1.3, z, 0.62) }) }
    } else if (l.gallery) {
      const g = l.gallery, z0 = -g.deep + 0.5, st = s.dressed; st.box([g.x0, -g.thick, z0], [g.x1, 0, 0.55]); st.sweep([[g.x0, -g.thick, 0.55], [g.x1, -g.thick, 0.55]], [0, 1, 0], [[0, 0], [0.05, 0.05], [0.2, 0.1], [0.32, 0.14], [g.thick, 0.1], [g.thick, 0]]); breast(st, g.x0, -l.main.waist / 2 - 0.05, 0.5, 0.95); breast(st, l.main.waist / 2 + 0.05, g.x1, 0.5, 0.95)
      for (const e of [-1, 1]) for (const z of [0.25, z0 + 0.25]) st.lathe([[0.26, -g.thick - g.under], [0.26, -g.thick - g.under + 0.2], [0.17, -g.thick - g.under + 0.36], [0.17, -g.thick - 0.45], [0.2, -g.thick - 0.4], [0.18, -g.thick - 0.35], [0.28, -g.thick - 0.06], [0.28, -g.thick]], e * (g.x1 - 0.35), z, 16)
    } else {
      // A swallow's nest hangs on a carved bracket that grows out of the wall.
      drop(s.timber, l.main.waist / 2 + 0.05, l.main.depth, 0, Math.min(2.8, l.main.width * 0.75), 0, 0); s.gold.lathe([[0, -Math.min(2.8, l.main.width * 0.75) - 0.2], [0.09, -Math.min(2.8, l.main.width * 0.75) - 0.08], [0.05, -Math.min(2.8, l.main.width * 0.75) + 0.05]], 0, -l.main.depth + 0.1, 12)
    }
  })
  return { shop: s, layout: l }
}
/** A bracket under a hanging case, drawn in like an upturned roof and ribbed. */
function drop(m: MeshBuilder, half: number, depth: number, top: number, h: number, _z: number, _r: number) {
  const n = 9, at = (t: number) => ({ w: half * (0.08 + 0.92 * t ** 0.62), d: depth * (0.12 + 0.88 * t ** 0.62), y: top - h * (1 - t) })
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at((i + 1) / n), B = -depth, pa: Vec3[] = [[-a.w, a.y, B], [-a.w * 0.72, a.y, B + a.d], [a.w * 0.72, a.y, B + a.d], [a.w, a.y, B]], pb: Vec3[] = [[-b.w, b.y, B], [-b.w * 0.72, b.y, B + b.d], [b.w * 0.72, b.y, B + b.d], [b.w, b.y, B]]
    for (let q = 0; q < 3; q++) m.quad(pa[q], pa[q + 1], pb[q + 1], pb[q])
  }
  for (const [x, z] of [[-0.72, 1], [0, 1], [0.72, 1], [-1, 0], [1, 0]]) { const path: Vec3[] = Array.from({ length: n + 1 }, (_, i) => { const q = at(i / n); return [x * q.w, q.y, -depth + z * q.d + 0.01] }); m.sweep(path, [1, 0, 0], [[-0.05, 0], [0, 0.07], [0.05, 0]]); m.sweep(path, [1, 0, 0], [[0.05, 0], [0, -0.07], [-0.05, 0]].reverse() as P2[]) }
  m.box([-half - 0.04, top - 0.14, -depth], [half + 0.04, top, 0.02])
}

/** The whole organ in one piece, numbered for the one stone material. */
export const packOrgan = (b: BuiltOrgan, d: BayDesign): Packed => merge(FINISHES.filter(f => b.shop[f].idx.length).map(f => ({ g: b.shop[f].build(), kind: kindOf(d, 'fitting', f) })))
/** The same, piece by piece, for the still renderer. */
export const organPieces = (b: BuiltOrgan): Piece[] => FINISHES.filter(f => b.shop[f].idx.length).map(f => ({ part: 'fitting' as const, finish: f as Finish, geometry: b.shop[f].build() }))
export { toGeometry }

/** Nobody walks through the columns under the gallery. */
export function blockGround(g: Ground, l: OrganLayout) {
  const c = Math.cos(l.turn), s = Math.sin(l.turn)
  for (const p of postsOf(l)) { const x = l.at.x + p.x * c + p.z * s, z = l.at.z - p.x * s + p.z * c, r = 0.45, i0 = Math.floor((x - r - g.x) / g.cell), i1 = Math.floor((x + r - g.x) / g.cell), j0 = Math.floor((z - r - g.z) / g.cell), j1 = Math.floor((z + r - g.z) / g.cell); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < g.w && j < g.h) g.solid[j * g.w + i] = 1 }
}
