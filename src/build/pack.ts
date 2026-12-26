import * as THREE from 'three'
import type { BayDesign, Dims } from '../model/params'
import { buildBay, type Bay, type Part, type Piece, type Traces } from './bay'
import type { TraceryPlan } from './shapes'
import { kindOf, partOfKind } from './stone'

/** Plain arrays, so that a worker can hand them over without copying. */
export interface Packed { pos: Float32Array; nor: Float32Array; uv: Float32Array; kind: Float32Array; idx: Uint32Array }
export type SetName = 'frame' | 'panel' | 'centre' | 'end'
export type PaneName = 'window' | 'aisle' | 'wall'
export const SETS: SetName[] = ['frame', 'panel', 'centre', 'end']
export interface Shape {
  dims: Dims
  window: TraceryPlan; aisleWindow: TraceryPlan; endWindow: TraceryPlan
  stone: Record<SetName, Packed>
  glass: Record<PaneName, Packed>
  traces: Traces
}
/** A plain double of the whole building, already placed, for gathering bounced light. */
export interface Double { stone: Packed[]; glass: Record<PaneName, Packed> }

export function merge(list: { g: THREE.BufferGeometry; kind: number; at?: THREE.Matrix4 }[]): Packed {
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
    out.uv.set(g.attributes.uv.array, v * 2); out.kind.fill(kind, v, v + c)
    for (let k = 0; k < I.length; k++) out.idx[i + k] = I[k] + v
    v += c; i += I.length
  }
  return out
}

const paneOf = (part: Part): PaneName => (part === 'aisle' ? 'aisle' : part === 'wall' ? 'wall' : 'window')

export function packBay(d: BayDesign, b: Bay = buildBay(d)): Shape {
  const stone = {} as Shape['stone'], glass = {} as Shape['glass']
  for (const s of SETS) {
    stone[s] = merge(b[s].filter(p => p.finish !== 'glass').map(p => ({ g: p.geometry, kind: kindOf(d, p.part, p.finish) })))
    for (const p of b[s]) if (p.finish === 'glass') glass[paneOf(p.part)] = merge([{ g: p.geometry, kind: 0 }])
  }
  return { dims: b.dims, window: b.window, aisleWindow: b.aisleWindow, endWindow: b.endWindow, stone, glass, traces: b.traces }
}

/** Where each set stands in a building of n bays: the turn about the vertical, and the distance along the nave. */
export function places(set: SetName, L: number, n: number): { z: number; turn: number }[] {
  const both = (z: number) => [{ z, turn: 0 }, { z, turn: Math.PI }]
  if (set === 'frame') return Array.from({ length: n + 1 }, (_, i) => both((i - n / 2) * L)).flat()
  if (set === 'end') return n > 1 ? [{ z: (-n / 2) * L, turn: Math.PI / 2 }, { z: (n / 2) * L, turn: -Math.PI / 2 }] : []
  const mid = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * L)
  return set === 'panel' ? mid.flatMap(both) : mid.map(z => ({ z, turn: 0 }))
}
export const placeMatrix = (p: { z: number; turn: number }) => new THREE.Matrix4().makeRotationY(p.turn).setPosition(0, 0, p.z)

/** Walls, webs, floor and glass in few triangles, with a drum for each pier. Carving hardly changes the light it returns. */
export function packDouble(d: BayDesign, bays: number): Double {
  const b = buildBay(d, true), g = b.dims, stone = Array.from({ length: bays + 1 }, () => [] as Parameters<typeof merge>[0]), glass = { window: [], aisle: [], wall: [] } as Record<PaneName, Parameters<typeof merge>[0]>
  const keep = (p: Piece) => p.finish !== 'dressed' && p.part !== 'buttress' && p.part !== 'flyer'
  for (const s of SETS) for (const place of places(s, g.L, bays)) {
    const at = placeMatrix(place), here = stone[Math.min(bays, Math.max(0, Math.round(place.z / g.L + bays / 2)))]
    for (const p of b[s]) if (keep(p)) (p.finish === 'glass' ? glass[paneOf(p.part)] : here).push({ g: p.geometry, kind: kindOf(d, p.part, p.finish), at })
    if (s === 'frame') here.push({ g: new THREE.CylinderGeometry(g.D * 0.55, g.D * 0.55, g.capital, 8, 1, true).translate(g.a, g.capital / 2, 0), kind: kindOf(d, 'pier', 'dressed'), at })
  }
  return { stone: stone.filter(l => l.length).map(merge), glass: { window: merge(glass.window), aisle: merge(glass.aisle), wall: merge(glass.wall) } }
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
export const partAt = (g: THREE.BufferGeometry, vertex: number) => partOfKind(g.attributes.kind.getX(vertex))
export const buffers = (...p: Packed[]) => p.flatMap(q => [q.pos.buffer, q.nor.buffer, q.uv.buffer, q.kind.buffer, q.idx.buffer] as ArrayBuffer[])
