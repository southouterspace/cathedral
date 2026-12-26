import * as THREE from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import type { PartId } from '../structure/analyse'
import type { BayDesign } from '../model/params'
import { buildBelfry, piecesAtRest } from '../belfry/build'
import type { BelfryDesign } from '../belfry/design'
import { build, type Scope } from './church'
import { belfryTowers } from './front'
import type { Part } from './pieces'
import { baseOf, toGeometry, type Shape } from './pack'
import { kindOf, partOfKind } from './stone'

/** What loses its support when a part gives way, and how long after the first crack it goes. */
const ORDER: Record<PartId, Partial<Record<Part, number>>> = {
  vault: { vault: 0, roof: 0.9 },
  flyer: { flyer: 0, wall: 0.9, window: 1, vault: 1.1, triforium: 1.5, roof: 1.3 },
  buttress: { buttress: 0, flyer: 0.4, vault: 1.1, wall: 1.3, window: 1.4, aisle: 0.8, roof: 1.5, triforium: 1.8 },
  wall: { wall: 0, window: 0.1, vault: 0.5, flyer: 0.6, roof: 0.7, triforium: 0.9 },
  pier: { pier: 0, arcade: 0.25, triforium: 0.4, wall: 0.5, window: 0.6, vault: 0.55, aisle: 0.7, flyer: 0.9, roof: 1 },
  crossing: { crossing: 0, vault: 0.4, wall: 0.6, arcade: 0.5, triforium: 0.6, window: 0.7, pier: 0.8, roof: 0.8, spire: 0.7, aisle: 0.9, flyer: 1.1 },
  tower: { tower: 0, spire: 0.15, buttress: 0.3, rose: 0.8, figure: 0.8, vault: 1.1, roof: 1, wall: 1.3, window: 1.3, arcade: 1.5, triforium: 1.4, pier: 1.6, aisle: 1.2, flyer: 1.2 },
  // A spire that goes over comes down through the first bays of the nave.
  spire: { spire: 0, roof: 1.2, vault: 1.5, window: 1.7 },
  fleche: { spire: 0, roof: 0.7, vault: 1 },
  ground: { pier: 0, arcade: 0.3, buttress: 0.5, triforium: 0.5, wall: 0.6, window: 0.7, vault: 0.7, aisle: 0.8, flyer: 0.6, roof: 1.1 },
}
/** The sets that belong to one place only, and what brings them down. Everything else is brought down wherever it stands. */
const FRONTS: PartId[] = ['tower', 'spire']
const falls = (cause: PartId, part: Part, set: string) => {
  const front = set === 'west front', middle = set === 'crossing'
  if (front && !FRONTS.includes(cause)) return undefined
  // The needle over the crossing goes down with the crossing, and with nothing else.
  if (part === 'spire' && !front && !(middle && !FRONTS.includes(cause))) return undefined
  if (middle && part === 'spire' && cause !== 'crossing' && cause !== 'fleche') return 1.3
  if (middle && part === 'crossing' && !FRONTS.includes(cause) && cause !== 'crossing' && cause !== 'fleche') return 1.2
  return ORDER[cause][part]
}
/** How far from where it began a fall can reach, in metres. */
export const REACH: Partial<Record<PartId, number>> = { tower: 24, spire: 26, fleche: 13 }
export const BREAKS = ['frame', 'flyer', 'buttress', 'panel', 'aisle', 'centre', 'corner', 'corner panel', 'corner centre', 'tower panel', 'crossing', 'apse', 'apse panel', 'apse corner', 'west front', 'belfry']

/** Cuts a mesh into loose stones: triangles that share a cell of space move together. */
function shatter(src: THREE.BufferGeometry, delay: number, solid: boolean, cell = 0.9): Broken {
  // Long faces are broken up first, or they would fall as splinters.
  const g = new TessellateModifier(cell * 1.3, 6).modify(src.toNonIndexed()), P = g.attributes.position, n = P.count
  const ids = new Int32Array(n / 3), sums: number[][] = [], keys = new Map<string, number>()
  for (let t = 0; t < n / 3; t++) {
    const c = [0, 1, 2].map(k => (P.getComponent(t * 3, k) + P.getComponent(t * 3 + 1, k) + P.getComponent(t * 3 + 2, k)) / 3)
    const key = `${Math.floor(c[0] / cell)},${Math.floor(c[1] / (cell * 0.7))},${Math.floor(c[2] / cell)}`
    let id = keys.get(key)
    if (id === undefined) { id = sums.length; keys.set(key, id); sums.push([0, 0, 0, 0]) }
    const s = sums[id]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++
    ids[t] = id
  }
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
  if (!src.boundingBox) src.computeBoundingBox()
  const { min, max } = src.boundingBox!, tall = Math.max(1, max.y - min.y)
  // Masonry comes down as blocks: each cell's skin shrinks away while a stone takes its place.
  const stones = solid ? sums.length : 0, m = n + stones * 36
  const grow = (name: 'position' | 'normal' | 'uv', size: number) => { const a = new Float32Array(m * size); a.set(g.attributes[name].array as Float32Array); return a }
  const pos = grow('position', 3), nor = grow('normal', 3), uv = grow('uv', 2), chunk = new Float32Array(m * 4), seed = new Float32Array(m * 4), kind = new Float32Array(m)
  const tag = (i: number, id: number, k: number) => {
    const [x, y, z, c] = sums[id], cy = y / c
    chunk.set([x / c, cy, z / c, delay + rnd(id, 9) * 0.45 + ((cy - min.y) / tall) * 0.35], i * 4)
    seed.set([rnd(id, 1), rnd(id, 2), rnd(id, 3), rnd(id, 4)], i * 4); kind[i] = k
  }
  for (let i = 0; i < n; i++) tag(i, ids[Math.floor(i / 3)], solid ? 1 : 0)
  if (solid) {
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), B = box.attributes
    for (let s = 0; s < stones; s++) {
      const [x, y, z, c] = sums[s], size = [0.45 + rnd(s, 5) * 0.5, 0.28 + rnd(s, 6) * 0.25, 0.35 + rnd(s, 7) * 0.4]
      for (let i = 0; i < 36; i++) {
        const at = n + s * 36 + i, p = [0, 1, 2].map(k => B.position.getComponent(i, k) * size[k] * (cell / 0.9))
        pos.set([x / c + p[0], y / c + p[1], z / c + p[2]], at * 3); nor.set([B.normal.getX(i), B.normal.getY(i), B.normal.getZ(i)], at * 3)
        uv.set(Math.abs(B.normal.getY(i)) > 0.5 ? [p[0] + s, p[2]] : [p[0] + p[2] + s, p[1]], at * 2); tag(at, s, 2)
      }
    }
    box.dispose()
  }
  g.dispose()
  return { pos, nor, uv, chunk, seed, tag: kind }
}

/** Stones that stay up are given a fall that never begins. */
function stand(src: THREE.BufferGeometry): Broken {
  const g = src.toNonIndexed(), n = g.attributes.position.count, chunk = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) chunk[i * 4 + 3] = 1e6
  return { pos: g.attributes.position.array as Float32Array, nor: g.attributes.normal.array as Float32Array, uv: g.attributes.uv.array as Float32Array, chunk, seed: new Float32Array(n * 4), tag: new Float32Array(n) }
}

interface Broken { pos: Float32Array; nor: Float32Array; uv: Float32Array; chunk: Float32Array; seed: Float32Array; tag: Float32Array }
export type Rubble = Broken & { kind: Float32Array }
export interface Wreck { stone: Record<string, Rubble | undefined>; glass: Record<string, Rubble | undefined>; transfer: ArrayBuffer[] }

/** A church of modern make, broken. It all hangs together, so it all comes down, and what carried it goes first. */
export function shatterShape(s: Shape): Wreck {
  const out: Wreck = { stone: {}, glass: {}, transfer: [] }
  for (const name of Object.keys(s.places)) {
    if (name === 'fittings' || name === 'benches') continue
    for (const k of ['stone', 'glass'] as const) {
      const p = s[k][name]; if (!p) continue
      // Every corner keeps the kind of the stone it came from: pieces are parted by kind before they are broken.
      const kinds = new Map<number, number[]>(); for (let t = 0; t < p.idx.length; t += 3) { const c = p.kind[p.idx[t]]; (kinds.get(c) ?? kinds.set(c, []).get(c)!).push(p.idx[t], p.idx[t + 1], p.idx[t + 2]) }
      const list = [...kinds].map(([kind, idx]) => {
        const g = toGeometry({ ...p, idx: new Uint32Array(idx) }), part = k === 'glass' ? 'window' : partOfKind(kind)
        return { kind, b: part === 'floor' ? stand(g) : shatter(g, k === 'glass' ? 0.5 : part === 'pier' || part === 'crossing' ? 0 : part === 'tower' || part === 'spire' ? 0.4 : 0.6, k === 'stone', name === 'tower' ? 3 : 1.6) }
      })
      out[k][name] = join(list, out)
    }
  }
  return out
}
const join = (list: { b: Broken; kind: number }[], out: Wreck): Rubble => {
    const total = list.reduce((s, x) => s + x.b.tag.length, 0)
    const r: Rubble = { pos: new Float32Array(total * 3), nor: new Float32Array(total * 3), uv: new Float32Array(total * 2), chunk: new Float32Array(total * 4), seed: new Float32Array(total * 4), tag: new Float32Array(total), kind: new Float32Array(total) }
    let v = 0
    for (const { b: x, kind } of list) {
      r.pos.set(x.pos, v * 3); r.nor.set(x.nor, v * 3); r.uv.set(x.uv, v * 2); r.chunk.set(x.chunk, v * 4); r.seed.set(x.seed, v * 4); r.tag.set(x.tag, v); r.kind.fill(kind, v, v + x.tag.length); v += x.tag.length
    }
    out.transfer.push(...Object.values(r).map(a => a.buffer as ArrayBuffer))
    return r
}

/** The whole bay broken for one cause, with everything that goes together in one mesh. */
export function shatterPacked(d: BayDesign, cause: PartId, codes: Record<string, number>, scope: Scope = 'bay', belfry: BelfryDesign | null = null): Wreck {
  const { groups } = build(d, scope, 1, false, !!belfry), out: Wreck = { stone: {}, glass: {}, transfer: [] }
  if (belfry && scope === 'church' && FRONTS.includes(cause)) groups.belfry = { pieces: piecesAtRest(buildBelfry(belfry, belfryTowers(d))), at: [] }
  for (const set of [...BREAKS, ...Object.keys(groups).filter(k => k.startsWith('own '))]) {
    const base = baseOf(set), mine = groups[set]?.d ?? d
    // What will not move is left as it is.
    if (!groups[set] || !groups[set].pieces.some(p => set === 'belfry' || falls(cause, p.part, base) !== undefined)) continue
    const stone: { b: Broken; kind: number }[] = []
    for (const p of groups[set].pieces) {
      const at = set === 'belfry' ? 0.2 : falls(cause, p.part, base), glass = p.finish === 'glass'
      const x = at === undefined ? stand(p.geometry) : shatter(p.geometry, at, !glass && p.finish !== 'lead' && set !== 'belfry', set === 'west front' ? 1.7 : 0.9)
      if (glass) out.glass[set] = join([{ b: x, kind: codes[p.pane!] ?? 32 }], out); else stone.push({ b: x, kind: kindOf(mine, p.part, p.finish) })
    }
    out.stone[set] = join(stone, out)
  }
  return out
}
