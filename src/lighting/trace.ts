import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { build } from '../build/church'
import { baseOf } from '../build/names'
import { kindOf, LAYERS, PARTS, TONES } from '../build/stone'
import { placeMatrix } from '../build/pack'
import type { BayDesign } from '../model/params'
import { MATERIALS } from '../structure/materials'
import { intensity, peak, STEPS, type Web } from './photometry'
import { acrossOf, type Church, type Lamp } from './place'
import { eyes, survey } from './survey'

type V3 = [number, number, number]
/** How finely each light's own map of shadows is drawn: texels across the whole of its beam. */
export const MAP = 48
/** Further off than anything stands. */
export const FAR = 400
/** A light does not see stone this close to it: its bracket, and the ledge it stands on. */
const NEAR = 0.35

/** The stones that stop light, and how much each throws back. */
interface Solid { bvh: MeshBVH; throws: Float32Array; church: Church; box: [V3, V3] }

const lum = (hex: string) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b }
/** The stone in the live view is its colour times the mean of its picture; the same is used here, so that the two agree. */
const MEAN: Partial<Record<(typeof LAYERS)[number], number>> = { paving: 0.27, lead: 0.1, brick: 0.26, oak: 0.2 }
function throwsBack(kind: number) {
  const tone = TONES[kind >> 9], layer = LAYERS[(kind >> 5) & 15], own = MATERIALS[tone as keyof typeof MATERIALS]?.tone ?? ({ lead: '#8e979c', paving: '#cfc4ad', gold: '#e8b64a', linen: '#f4efe2', marble: '#e6dfd0', dark: '#57504a', iron: '#3a3836', bronze: '#8a6236' } as Record<string, string>)[tone] ?? '#d8cfba'
  return Math.max(0.03, lum(own) * (MEAN[layer] ?? 0.37))
}

let last: { key: string; solid: Solid } | null = null
/** The church without its fine carving, as one mesh that rays can be sent through. Piers become drums. */
export function solidOf(d: BayDesign): Solid {
  const key = JSON.stringify(d); if (last?.key === key) return last.solid
  const b = build(d, 'church', 5, true), g = b.dims, pos: number[] = [], throws: number[] = [], v = new THREE.Vector3()
  const add = (q: THREE.BufferGeometry, at: THREE.Matrix4, back: number, both = false) => {
    const p = q.attributes.position, n = p.count, xyz = new Float32Array(n * 3), idx = q.index
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(at); xyz[i * 3] = v.x; xyz[i * 3 + 1] = v.y; xyz[i * 3 + 2] = v.z }
    const count = idx ? idx.count : n
    for (let i = 0; i + 2 < count; i += 3) { const a = idx ? idx.getX(i) : i, c = idx ? idx.getX(i + 1) : i + 1, e = idx ? idx.getX(i + 2) : i + 2; for (const t of both ? [[a, c, e], [a, e, c]] : [[a, c, e]]) { for (const j of t) pos.push(xyz[j * 3], xyz[j * 3 + 1], xyz[j * 3 + 2]); throws.push(back) } }
  }
  const PLAIN = new Set(['frame', 'panel', 'aisle', 'corner panel', 'apse panel', 'tower panel', 'centre', 'corner centre', 'respond', 'corbelled respond'])
  for (const [set, { pieces, at, d: mine = d }] of Object.entries(b.groups)) {
    const name = baseOf(set), use = pieces.filter(q => q.finish !== 'flame' && q.part !== 'crypt' && !(PLAIN.has(name) && (q.finish === 'dressed' || q.finish === 'shaft' || q.finish === 'stem')) && !(name === 'buttress' && q.finish !== 'wall' && q.finish !== 'dressed'))
    const drum = name === 'frame' ? [new THREE.CylinderGeometry(g.D * 0.56, g.D * 0.56, g.capital, 10, 1, true).translate(g.a, g.capital / 2, 0), new THREE.CylinderGeometry(0.34, 0.34, g.spring - g.capital, 6, 1, true).translate(g.va + 0.05, (g.spring + g.capital) / 2, 0)] : []
    for (const p of at) { const m = placeMatrix(p); for (const q of use) add(q.geometry, m, q.finish === 'glass' ? 0.08 : throwsBack(kindOf(mine, q.part, q.finish)), q.finish === 'glass'); for (const q of drum) add(q, m, throwsBack(kindOf(mine, PARTS[0], 'dressed'))) }
  }
  // The open ground about the church.
  const Y = -0.03, W = 260; for (const t of [[-W, Y, W, W, Y, W, W, Y, -W], [-W, Y, W, W, Y, -W, -W, Y, -W]]) { pos.push(...t); throws.push(0.14) }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); q.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), 1))
  // The tree sorts triangles by moving their indices, so what each throws back is looked up by its first corner.
  const solid: Solid = { bvh: new MeshBVH(q, { targetLeafSize: 6 } as object), throws: Float32Array.from(throws), church: { scope: 'church', plan: b.plan, niches: b.niches, fitted: b.fitted }, box: [b.box.min, b.box.max] }
  last = { key, solid }; return solid
}

const ray = new THREE.Ray()
function strike(s: Solid, o: V3, v: V3, near: number, far: number) { ray.origin.set(...o); ray.direction.set(...v); return s.bvh.raycastFirst(ray, THREE.FrontSide, near, far) }
const behind = (s: Solid, hit: { face?: { a: number } | null }) => s.throws[Math.floor(hit.face!.a / 3)]

// ---- The light that has already been thrown back once or more ---------------------------------------------
/** Boxes of air, each holding how much light passes through it along each of six ways. Inside and outside have their own. */
export interface Air { min: V3; n: V3; cell: number }
export function airs(s: Church, top: number): { inside: Air; outside: Air } {
  const l = s.plan, g = l.g, make = (lo: V3, hi: V3, most: number, least: number): Air => { const size = hi.map((v, i) => v - lo[i]), cell = Math.max(least, Math.cbrt((size[0] * size[1] * size[2]) / most)); return { min: lo, cell, n: size.map(v => Math.max(2, Math.ceil(v / cell))) as V3 } }
  const wide = Math.max(l.south, l.corner) + 2
  return { inside: make([-wide, -0.5, -l.far], [wide, (l.dome?.crown ?? g.H) + 1, l.west + 1], 14000, 2), outside: make([-wide - 9, -0.5, -l.far - 9], [wide + 9, Math.min(top, l.dome?.top ?? g.wallTop + g.roofRise), l.west + l.front + 22], 12000, 3) }
}
export const cells = (a: Air) => a.n[0] * a.n[1] * a.n[2]
/** How much light falls on a small plate at p that faces along n. `six` holds the six ways for each box. */
export function bounced(a: Air, six: Float32Array, p: V3, n: V3) {
  const q = [0, 1, 2].map(i => Math.min(a.n[i] - 1.001, Math.max(0, (p[i] + n[i] * a.cell * 0.5 - a.min[i]) / a.cell - 0.5))), i0 = q.map(Math.floor), f = q.map((v, i) => v - i0[i]); let out = 0
  for (let c = 0; c < 8; c++) {
    const o = [c & 1, (c >> 1) & 1, c >> 2], w = o.reduce((m, b, i) => m * (b ? f[i] : 1 - f[i]), 1); if (w < 1e-5) continue
    const at = 6 * (i0[0] + o[0] + a.n[0] * (i0[1] + o[1] + a.n[1] * (i0[2] + o[2])))
    for (let k = 0; k < 3; k++) out += w * n[k] * n[k] * six[at + k * 2 + (n[k] < 0 ? 1 : 0)]
  }
  return out
}

/** A steady run of chance numbers, so that the same church always gives the same figures. */
function chance(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** Picks directions as often as the web throws light along them. */
function thrower(w: Web) {
  const n = STEPS * 2, m = w.rows.length === 1 ? 1 : 32, sums = new Float64Array(n * m); let s = 0
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * w.reach; s += intensity(w, t, ((j + 0.5) / m) * 2 * Math.PI) * Math.sin(t); sums[j * n + i] = s }
  return (u: number, a: number, b: number): [number, number] => { let lo = 0, hi = sums.length - 1; const x = u * s; while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < x) lo = mid + 1; else hi = mid } return [(((lo % n) + a) / n) * w.reach, ((Math.floor(lo / n) + b) / m) * 2 * Math.PI] }
}
const turned = (l: Lamp, t: number, f: number): V3 => { const [x, y, z] = l.aim, e = l.side, h: V3 = [y * e[2] - z * e[1], z * e[0] - x * e[2], x * e[1] - y * e[0]], c = Math.cos(t), s = Math.sin(t), a = Math.cos(f) * s, b = Math.sin(f) * s; return [x * c + e[0] * a + h[0] * b, y * c + e[1] * a + h[1] * b, z * c + e[2] * a + h[2] * b] }
/** Candela of a lamp at full towards a unit vector away from it. */
export function towards(l: Lamp, v: V3) {
  const c = v[0] * l.aim[0] + v[1] * l.aim[1] + v[2] * l.aim[2], t = Math.acos(Math.min(1, Math.max(-1, c))); if (t >= l.web.reach) return 0
  const e = l.side, a = v[0] * e[0] + v[1] * e[1] + v[2] * e[2], h = v[0] * (l.aim[1] * e[2] - l.aim[2] * e[1]) + v[1] * (l.aim[2] * e[0] - l.aim[0] * e[2]) + v[2] * (l.aim[0] * e[1] - l.aim[1] * e[0])
  return (intensity(l.web, t, Math.atan2(h, a)) * l.lumens) / 1000
}

/** What one group of lights does at full, worked out by following its light through the church. */
export interface Lit {
  /** A map of distances for each light, MAP by MAP, seen from it. */
  maps: Float32Array
  /** Light thrown back into the air, for the inside or the outside. */
  air: Float32Array
  /** Lux at every point of every plane, straight and thrown back together. */
  lux: Record<string, Float32Array>
  /** For every eye, the sum that the rule for glare takes of these lights. It grows with the square of their level. */
  glare: Float32Array
  /** Light that falls about each eye from elsewhere, which softens the glare. */
  around: Float32Array
  /** Lumens that leave the lights, and those that go straight up past the church into the sky. */
  lumens: number; sky: number
  /** How many times stronger the lights are now than when `air` was worked out. */
  k?: number
}
const PHOTONS = 5000
export function lit(d: BayDesign, lamps: Lamp[], outside: boolean): Lit {
  const s = solidOf(d), planes = survey(s.church), look = eyes(s.church), air = airs(s.church, s.box[1][1])[outside ? 'outside' : 'inside']
  const maps = new Float32Array(lamps.length * MAP * MAP), six = new Float32Array(cells(air) * 6)
  lamps.forEach((l, i) => {
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) { const u = ((x + 0.5) / MAP) * 2 - 1, v = ((y + 0.5) / MAP) * 2 - 1, r = Math.hypot(u, v), t = r * l.web.reach; maps[(i * MAP + y) * MAP + x] = r > 1.08 || t > Math.PI ? FAR : (strike(s, l.at, turned(l, t, Math.atan2(v, u)), NEAR, FAR)?.distance ?? FAR) }
  })
  // Light is followed in small parcels from stone to stone.
  const rnd = chance(7 + lamps.length), total = lamps.reduce((a, l) => a + l.lumens * l.level, 0), each = total / PHOTONS, vol = air.cell ** 3; let sky = 0
  const webs = new Map<Web, ReturnType<typeof thrower>>(), share = lamps.map(l => (l.lumens * l.level) / Math.max(1e-9, total)); let acc = 0, li = 0
  if (total > 0) for (let n = 0; n < PHOTONS; n++) {
    while (li < lamps.length - 1 && (n + 0.5) / PHOTONS > acc + share[li]) acc += share[li++]
    const l = lamps[li]; let th = webs.get(l.web); if (!th) webs.set(l.web, (th = thrower(l.web)))
    let o = l.at, v = turned(l, ...th(rnd(), rnd(), rnd())), w = each, near = NEAR
    for (let b = 0; b < 6; b++) {
      const hit = strike(s, o, v, near, FAR), far = hit?.distance ?? 60
      if (b > 0) {
        const step = air.cell * 0.6, k = Math.max(1, Math.ceil(far / step)), ds = far / k
        for (let i = 0; i < k; i++) {
          const t = (i + rnd()) * ds, x = Math.floor((o[0] + v[0] * t - air.min[0]) / air.cell), y = Math.floor((o[1] + v[1] * t - air.min[1]) / air.cell), z = Math.floor((o[2] + v[2] * t - air.min[2]) / air.cell)
          if (x < 0 || y < 0 || z < 0 || x >= air.n[0] || y >= air.n[1] || z >= air.n[2]) continue
          // A plate that faces against the light's way takes it in.
          const at = 6 * (x + air.n[0] * (y + air.n[1] * z)), e = (w * ds) / vol; for (let c = 0; c < 3; c++) six[at + c * 2 + (v[c] > 0 ? 1 : 0)] += e * Math.abs(v[c])
        }
      }
      if (!hit) { if (!b && v[1] > 0) sky += w; break }
      w *= behind(s, hit); if (w < each * 0.004) break
      const nrm = hit.face!.normal, N: V3 = [nrm.x, nrm.y, nrm.z], T = acrossOf(N), B: V3 = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]], r = Math.sqrt(rnd()), f = rnd() * 2 * Math.PI, c = Math.sqrt(1 - r * r), a = r * Math.cos(f), e = r * Math.sin(f)
      o = [hit.point.x + N[0] * 0.01, hit.point.y + N[1] * 0.01, hit.point.z + N[2] * 0.01]; v = [N[0] * c + T[0] * a + B[0] * e, N[1] * c + T[1] * a + B[1] * e, N[2] * c + T[2] * a + B[2] * e]; near = 0.005
    }
  }
  const lux: Record<string, Float32Array> = {}
  for (const p of planes) {
    const out = (lux[p.id] = new Float32Array(p.at.length)); if (!!p.outside !== outside) continue
    p.at.forEach((q, i) => {
      let e = bounced(air, six, q, p.normal)
      for (const l of lamps) {
        const v: V3 = [q[0] - l.at[0], q[1] - l.at[1], q[2] - l.at[2]], r = Math.hypot(...v), u: V3 = [v[0] / r, v[1] / r, v[2] / r], face = -(u[0] * p.normal[0] + u[1] * p.normal[1] + u[2] * p.normal[2]); if (face <= 0) continue
        const add = (towards(l, u) * l.level * face) / (r * r); if (add > 0.02 && !(r > NEAR && strike(s, l.at, u, NEAR, r - 0.12))) e += add
      }
      out[i] = e
    })
  }
  const glare = new Float32Array(look.length), around = new Float32Array(look.length)
  if (!outside) look.forEach((q, i) => { for (const l of lamps) glare[i] += dazzle(s, q.at, q.look, l); around[i] = bounced(air, six, q.at, unit([-q.look[0], 0, -q.look[2]])) || 0 })
  return { maps, air: six, lux, glare, around, lumens: total, sky }
}
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** The lit face of each kind of fitting, in square metres, kept here so that a worker needs no more than the lamp. */
const AREA: Record<Lamp['fixture'], number> = { projector: 0.011, linear: 0.05, inground: 0.03, lantern: 0.42, crown: 0.3, candles: 0.1, bollard: 0.05 }
/** One light's part in the sum of the unified glare rating of CIE 117: its luminance squared, times the angle it fills, over Guth's index for where it stands in view. */
function dazzle(s: Solid, eye: V3, look: V3, l: Lamp) {
  const v: V3 = [l.at[0] - eye[0], l.at[1] - eye[1], l.at[2] - eye[2]], r = Math.hypot(...v); if (r < 0.5 || r > 70) return 0
  const u: V3 = [v[0] / r, v[1] / r, v[2] / r], f = unit(look), c = u[0] * f[0] + u[1] * f[1] + u[2] * f[2]; if (c < 0.1) return 0
  const beta = (Math.acos(c) * 180) / Math.PI; if (beta > 62) return 0
  // Some light always strays out of a beam. A louvre holds most of it back.
  const stray = ((1 - l.louvre) * 0.03 * l.lumens) / (2 * Math.PI), I = (towards(l, [-u[0], -u[1], -u[2]]) + (l.hook ? 0 : stray)) * l.level; if (I < 1 || strike(s, eye, u, 0.05, r - 0.4)) return 0
  const S: V3 = acrossOf(f), side = Math.abs(u[0] * S[0] + u[1] * S[1] + u[2] * S[2]), up = Math.abs(u[1]), a = (Math.atan2(side, up) * 180) / Math.PI
  const guth = Math.exp((35.2 - 0.31889 * a - 1.22 * Math.exp((-2 * a) / 9)) * 1e-3 * beta + (21 + 0.26667 * a - 0.002963 * a * a) * 1e-5 * beta * beta), A = AREA[l.fixture], L = I / A
  return (L * L * (A / (r * r))) / (guth * guth)
}
export const brightest = (l: Lamp) => (peak(l.web) * l.lumens) / 1000
