import * as THREE from 'three'
import type { BayDesign, Dims } from '../model/params'
import type { Plan } from '../model/plan'
import type { Traces } from './bay'
import { build, type Place, type Scope } from './church'
import type { Fitted } from './fittings'
import type { Niche } from './front'
import type { Part } from './pieces'
import type { StoryWindow } from '../model/windows'
import type { TraceryPlan } from './shapes'
import { kindOf, partOfKind } from './stone'

/** Plain arrays, so that a worker can hand them over without copying. */
export interface Packed { pos: Float32Array; nor: Float32Array; uv: Float32Array; kind: Float32Array; idx: Uint32Array }
/** Which layers of the glass hold the pictures of one kind of window. */
export interface Sheet { base: number; count: number }
export interface Shape {
  scope: Scope
  dims: Dims
  plan: Plan
  stone: Record<string, Packed>
  /** Glass by set, and flames by set, standing wherever that set stands. */
  glass: Record<string, Packed>
  flame: Record<string, Packed>
  places: Record<string, Place[]>
  windows: Record<string, TraceryPlan>
  sheets: Record<string, Sheet>
  traces: Traces
  niches: Niche[]
  story: StoryWindow[]
  alone: Record<string, { pane: string; turn: number }>
  fitted: Fitted
  box: { min: [number, number, number]; max: [number, number, number] }
  /** How a hall draws in as it rises: its height at x is H (1 − |x / half|^k)^m. Left out, its walls stand straight. */
  bow?: [number, number]
  /** A crossing wider and higher than the arms that meet in it: half its width, and its height. */
  cross?: [number, number]
  /** True where the arms of the cross have no aisles. */
  bare?: boolean
  /** Thickness of the walls of the vessel, so that their feet over the aisles count as indoors. */
  wall?: number
}
/** Where a walker may stand: 1 marks stone. Rows run along z. */
export interface Ground { x: number; z: number; cell: number; w: number; h: number; solid: Uint8Array }
/** A plain double of the whole building, already placed, for gathering bounced light and for feeling one's way about. */
export interface Double { stone: Packed[]; glass: Packed[]; ground: Ground }

/** The same mass in far fewer triangles: corners that fall in one small cube become one, and what vanishes is let go. */
export function thin(p: Packed, cell: number): Packed {
  const find = new Map<string, number>(), pos: number[] = [], nor: number[] = [], uv: number[] = [], kind: number[] = [], idx: number[] = [], seen = new Set<string>()
  const near = (v: number) => Math.round(v / cell), of = (i: number) => {
    const a = i * 3, k = `${near(p.pos[a])},${near(p.pos[a + 1])},${near(p.pos[a + 2])},${p.kind[i]},${Math.round(p.nor[a])}${Math.round(p.nor[a + 1])}${Math.round(p.nor[a + 2])}`
    let n = find.get(k); if (n === undefined) { n = kind.length; find.set(k, n); for (let j = 0; j < 3; j++) { pos.push(near(p.pos[a + j]) * cell); nor.push(p.nor[a + j]) } uv.push(p.uv[i * 2], p.uv[i * 2 + 1]); kind.push(p.kind[i]) }
    return n
  }
  const same = (a: number, b: number) => pos[a * 3] === pos[b * 3] && pos[a * 3 + 1] === pos[b * 3 + 1] && pos[a * 3 + 2] === pos[b * 3 + 2]
  for (let t = 0; t < p.idx.length; t += 3) {
    const a = of(p.idx[t]), b = of(p.idx[t + 1]), c = of(p.idx[t + 2]); if (same(a, b) || same(b, c) || same(a, c)) continue
    const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue
    seen.add(k); idx.push(a, b, c)
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), kind: new Float32Array(kind), idx: new Uint32Array(idx) }
}

/** The double of a building that is already packed, sorted into tracts so that a probe need draw only what it sees. */
export function doubleOf(s: Shape): Double {
  type List = Parameters<typeof merge>[0]
  const CELL = 24, stone = new Map<string, List>(), glass = new Map<string, List>(), all: { g: THREE.BufferGeometry; at: THREE.Matrix4 }[] = []
  // What stands on the floor is felt as it is, but light sees everything a little coarsely.
  const cell = Math.min(1.6, Math.max(0.35, s.dims.a * 0.1))
  for (const [name, at] of Object.entries(s.places)) for (const [from, to] of [[s.stone, stone], [s.glass, glass]] as const) {
    if (!from[name] || name === 'tower') continue
    const g = toGeometry(from[name]), q = thin(from[name], from === s.glass ? cell * 0.6 : cell), few = toGeometry(q)
    if (!q.idx.length) continue
    few.computeBoundingBox(); const mid = few.boundingBox!.getCenter(new THREE.Vector3())
    at.forEach((p, i) => {
      const m = placeMatrix(p), c = mid.clone().applyMatrix4(m), k = `${Math.round(c.x / CELL)},${Math.round(c.z / CELL)}`, kind = from[name].kind[0]
      // The kinds of the stone are kept corner by corner; the glass all shares one.
      ;(to.get(k) ?? to.set(k, []).get(k)!).push({ g: few, kind: to === glass ? kind + (i % HUES_IN(kind)) : q.kind, at: m }); if (to === stone) all.push({ g, at: m })
    })
  }
  return { stone: [...stone.values()].map(merge), glass: [...glass.values()].map(merge), ground: feel(all, s.box) }
}
const HUES_IN = (kind: number) => Math.max(1, Math.floor((kind % PANE) / PICK))

/** How many different pictures are painted for each kind of window, before they repeat. */
const PICTURES: Record<string, number> = { window: 5, aisle: 5, corner: 1, apse: 3, chapel: 5, rose: 1, rose2: 1, lancet: 3, side: 1, wall: 1 }
export function sheetsFor(windows: Record<string, TraceryPlan>, shows: Record<string, number> = {}) {
  const out: Record<string, Sheet> = {}; let base = 0
  for (const k of Object.keys(windows)) { out[k] = { base, count: shows[k] ?? PICTURES[k] ?? 1 }; base += out[k].count }
  return out
}
/** How a pane packs its first picture, the number of pictures and its own turn into one number. */
export const PICK = 128, PANE = PICK * PICK
/** The picture a pane shows is its own turn plus the turn of the place it stands in. */
const paneCode = (s: Sheet | undefined, turn: number) => (s ? s.base * PANE + s.count * PICK + (turn % s.count) : PICK)
export const layerOf = (code: number, pick: number) => { const base = Math.floor(code / PANE), rest = code - base * PANE, count = Math.max(1, Math.floor(rest / PICK)); return base + (((rest % PICK) + pick) % count) }

export function merge(list: { g: THREE.BufferGeometry; kind: number | Float32Array; at?: THREE.Matrix4 }[]): Packed {
  let n = 0, m = 0
  for (const { g } of list) { n += g.attributes.position.count; m += g.index!.count }
  const out: Packed = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), kind: new Float32Array(n), idx: new Uint32Array(m) }
  let v = 0, i = 0
  for (const { g, kind, at } of list) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index!.array, c = g.attributes.position.count
    if (at) {
      const e = at.elements
      for (let k = 0; k < c * 3; k += 3) {
        const x = P[k], y = P[k + 1], z = P[k + 2], a = N[k], b = N[k + 1], d = N[k + 2], o = v * 3 + k
        out.pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; out.pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out.pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
        out.nor[o] = e[0] * a + e[4] * b + e[8] * d; out.nor[o + 1] = e[1] * a + e[5] * b + e[9] * d; out.nor[o + 2] = e[2] * a + e[6] * b + e[10] * d
      }
    } else { out.pos.set(P, v * 3); out.nor.set(N, v * 3) }
    out.uv.set(g.attributes.uv.array, v * 2); if (typeof kind === 'number') out.kind.fill(kind, v, v + c); else out.kind.set(kind, v)
    for (let k = 0; k < I.length; k++) out.idx[i + k] = I[k] + v
    v += c; i += I.length
  }
  return out
}
/** `hung` leaves the towers empty, for a belfry to be hung in them. */
/** A part that stands alone is named after the set it was taken from. */
export const baseOf = (set: string) => (set.startsWith('own ') ? set.slice(4).split('|')[0] : set)
export function packShape(d: BayDesign, scope: Scope, bays: number, hung = false): Shape {
  const b = build(d, scope, bays, false, hung), sheets = sheetsFor(b.windows, b.shows), stone: Shape['stone'] = {}, glass: Shape['glass'] = {}, flame: Shape['flame'] = {}, places: Shape['places'] = {}
  for (const [name, { pieces, at, d: mine = d }] of Object.entries(b.groups)) {
    places[name] = at
    const solid = pieces.filter(p => p.finish !== 'glass' && p.finish !== 'flame'), panes = pieces.filter(p => p.finish === 'glass'), fire = pieces.filter(p => p.finish === 'flame')
    if (solid.length) stone[name] = merge(solid.map(p => ({ g: p.geometry, kind: kindOf(mine, p.part, p.finish) })))
    if (panes.length) glass[name] = merge(panes.map(p => ({ g: p.geometry, kind: paneCode(sheets[p.pane!], p.turn ?? 0) })))
    if (fire.length) flame[name] = merge(fire.map(p => ({ g: p.geometry, kind: 0 })))
  }
  return { scope, dims: b.dims, plan: b.plan, stone, glass, flame, places, windows: b.windows, sheets, traces: b.traces, niches: b.niches, fitted: b.fitted, story: b.story, alone: b.alone, box: b.box }
}

export const placeMatrix = (p: { x: number; z: number; turn: number }) => new THREE.Matrix4().makeRotationY(p.turn).setPosition(p.x, 0, p.z)

/** Walls, webs, floor and glass in few triangles, with a drum for each pier. Carving hardly changes the light it returns. */
export function packDouble(d: BayDesign, scope: Scope, bays: number): Double {
  const b = build(d, scope, bays, true), g = b.dims, sheets = sheetsFor(b.windows, b.shows), CELL = 14
  type List = Parameters<typeof merge>[0]
  const stone = new Map<string, List>(), glass = new Map<string, List>(), all: { g: THREE.BufferGeometry; at: THREE.Matrix4 }[] = []
  const into = (m: Map<string, List>, off: THREE.Matrix4, x: List[number]) => { const e = off.elements, k = `${Math.round(e[12] / CELL)},${Math.round(e[14] / CELL)}`; (m.get(k) ?? m.set(k, []).get(k)!).push(x) }
  for (const [set, { pieces, at, d: mine = d }] of Object.entries(b.groups)) at.forEach((p, i) => {
    const name = baseOf(set)
    const place = placeMatrix(p), here = placeMatrix(p).multiply(new THREE.Matrix4().makeTranslation(g.a, 0, 0))
    for (const q of pieces) {
      if (q.finish === 'flame') continue
      if (q.finish !== 'glass') all.push({ g: q.geometry, at: place })
      if (q.finish === 'glass') { const s = sheets[q.pane!], code = paneCode(s, 0), turn = ((q.turn ?? 0) + (p.pane ?? i)) % s.count; into(glass, here, { g: q.geometry, kind: code + turn, at: place }) }
      else if (!(q.finish === 'dressed' && name in { frame: 1, panel: 1, aisle: 1, 'corner panel': 1, 'apse panel': 1, 'tower panel': 1, centre: 1, 'corner centre': 1 }) && q.part !== 'buttress' && q.part !== 'flyer' && q.part !== 'spire') into(stone, here, { g: q.geometry, kind: kindOf(mine, q.part, q.finish), at: place })
    }
    if (name === 'frame') { const drum = new THREE.CylinderGeometry(g.D * 0.55, g.D * 0.55, g.capital, 8, 1, true).translate(g.a, g.capital / 2, 0); into(stone, here, { g: drum, kind: kindOf(mine, 'pier', 'dressed'), at: place }) }
  })
  return { stone: [...stone.values()].map(merge), glass: [...glass.values()].map(merge), ground: feel(all, b.box) }
}

/** Marks every spot where stone stands between a walker's shin and head. */
function feel(all: { g: THREE.BufferGeometry; at: THREE.Matrix4 }[], box: Shape['box']): Ground {
  const cell = 0.14, edge = 60, x = box.min[0] - 4, z = box.min[2] - 4, w = Math.ceil((box.max[0] + 4 - x) / cell), h = Math.ceil((box.max[2] + edge - z) / cell), solid = new Uint8Array(w * h), lo = 0.62, hi = 1.55
  const line = (ax: number, az: number, bx: number, bz: number) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.7))); for (let i = 0; i <= n; i++) { const c = Math.floor((ax + ((bx - ax) * i) / n - x) / cell), r = Math.floor((az + ((bz - az) * i) / n - z) / cell); if (c >= 0 && c < w && r >= 0 && r < h) solid[r * w + c] = 1 } }
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (const { g, at } of all) {
    const P = g.attributes.position.array, I = g.index!.array, e = at.elements
    for (let t = 0; t < I.length; t += 3) {
      for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; v[k * 3] = e[0] * P[i] + e[8] * P[i + 2] + e[12]; v[k * 3 + 1] = P[i + 1]; v[k * 3 + 2] = e[2] * P[i] + e[10] * P[i + 2] + e[14] }
      if (Math.max(v[1], v[4], v[7]) < lo || Math.min(v[1], v[4], v[7]) > hi) continue
      for (const y of [lo, 1.1, hi]) {
        const hit: number[] = []
        for (let k = 0; k < 3; k++) { const a = k * 3, b = ((k + 1) % 3) * 3; if (v[a + 1] > y !== v[b + 1] > y) { const s = (y - v[a + 1]) / (v[b + 1] - v[a + 1]); hit.push(v[a] + (v[b] - v[a]) * s, v[a + 2] + (v[b + 2] - v[a + 2]) * s) } }
        if (hit.length === 4) line(hit[0], hit[1], hit[2], hit[3])
      }
    }
  }
  return { x, z, cell, w, h, solid }
}

/** Creases and borders, as pairs of points, each with its part's number. */
export function edges(p: Packed, angle = 20): { pos: Float32Array; kind: Float32Array } {
  const limit = Math.cos((angle * Math.PI) / 180), n = p.pos.length / 3, ids = new Int32Array(n), seen = new Map<number, number>()
  // Points a tenth of a millimetre apart are one point.
  const q = (v: number) => Math.round(v * 1e4) + 5e6
  for (let i = 0; i < n; i++) {
    const a = q(p.pos[i * 3]) * 1.7e7 + q(p.pos[i * 3 + 1]), key = (a % 9007199254) * 1e6 + ((q(p.pos[i * 3 + 2]) * 7919 + Math.floor(a / 9007199254) * 104729) % 1e6)
    const hit = seen.get(key)
    if (hit === undefined) { seen.set(key, i); ids[i] = i } else ids[i] = hit
  }
  const open = new Map<number, number[]>(), out: number[] = [], kinds: number[] = []
  const put = (a: number, b: number) => { out.push(p.pos[a * 3], p.pos[a * 3 + 1], p.pos[a * 3 + 2], p.pos[b * 3], p.pos[b * 3 + 1], p.pos[b * 3 + 2]); kinds.push(p.kind[a], p.kind[b]) }
  for (let t = 0; t < p.idx.length; t += 3) {
    const v = [ids[p.idx[t]], ids[p.idx[t + 1]], ids[p.idx[t + 2]]]
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue
    const [A, B, C] = v.map(i => i * 3), P = p.pos
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], wx = P[C] - P[A], wy = P[C + 1] - P[A + 1], wz = P[C + 2] - P[A + 2]
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3], back = b * n + a, other = open.get(back)
      if (other) { if (other[0] * nx + other[1] * ny + other[2] * nz <= limit * l) put(a, b); open.delete(back) } else open.set(a * n + b, [nx / l, ny / l, nz / l, a, b])
    }
  }
  for (const o of open.values()) put(o[3], o[4])
  return { pos: new Float32Array(out), kind: new Float32Array(kinds) }
}

export function toGeometry(p: Packed) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('kind', new THREE.BufferAttribute(p.kind, 1))
  g.setIndex(new THREE.BufferAttribute(p.idx, 1))
  return g
}
/** Which part a corner of a packed set belongs to. */
export const partAt = (g: THREE.BufferGeometry, vertex: number): Part => partOfKind(g.attributes.kind.getX(vertex))
export const buffers = (...p: Packed[]) => p.flatMap(q => [q.pos.buffer, q.nor.buffer, q.uv.buffer, q.kind.buffer, q.idx.buffer] as ArrayBuffer[])
