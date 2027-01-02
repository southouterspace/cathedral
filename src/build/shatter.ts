import * as THREE from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import type { PartId } from '../structure/analyse'
import type { BayDesign } from '../model/params'
import { buildBelfry, piecesAtRest } from '../belfry/build'
import type { BelfryDesign } from '../belfry/design'
import { build, type Scope } from './church'
import { sunk, within } from '../chapels/crypt'
import { belfryTowers } from './front'
import type { Part } from './pieces'
import { baseOf } from './names'
import { kindOf } from './stone'

/** What loses its support when a part gives way, and how long after the first crack it goes. */
const ORDER: Record<PartId, Partial<Record<Part, number>>> = {
  vault: { vault: 0, roof: 0.9 },
  flyer: { flyer: 0, wall: 0.9, window: 1, vault: 1.1, triforium: 1.5, roof: 1.3 },
  buttress: { buttress: 0, flyer: 0.4, vault: 1.1, wall: 1.3, window: 1.4, aisle: 0.8, roof: 1.5, triforium: 1.8 },
  wall: { wall: 0, window: 0.1, vault: 0.5, flyer: 0.6, roof: 0.7, triforium: 0.9 },
  pier: { pier: 0, arcade: 0.25, triforium: 0.4, wall: 0.5, window: 0.6, vault: 0.55, aisle: 0.7, flyer: 0.9, roof: 1 },
  crossing: { crossing: 0, dome: 0.3, vault: 0.4, wall: 0.6, arcade: 0.5, triforium: 0.6, window: 0.7, pier: 0.8, roof: 0.8, spire: 0.7, aisle: 0.9, flyer: 1.1 },
  // A dome comes down through its own eye, and takes the drum with it. The arches it stood on may stay up.
  dome: { dome: 0, roof: 0.9 },
  tower: { tower: 0, spire: 0.15, buttress: 0.3, rose: 0.8, figure: 0.8, vault: 1.1, roof: 1, wall: 1.3, window: 1.3, arcade: 1.5, triforium: 1.4, pier: 1.6, aisle: 1.2, flyer: 1.2 },
  // A spire that goes over comes down through the first bays of the nave.
  spire: { spire: 0, roof: 1.2, vault: 1.5, window: 1.7 },
  fleche: { spire: 0, roof: 0.7, vault: 1 },
  // The vaults of a crypt take the floor with them and what stands on it. The church stands on its own piers.
  crypt: { crypt: 0, floor: 0.35, fitting: 0.4, figure: 0.4, seat: 0.4, altar: 0.4 },
  footing: { crypt: 0, floor: 0.2, fitting: 0.3, figure: 0.3, seat: 0.3, altar: 0.3, pier: 0.5, arcade: 0.8, triforium: 1, wall: 1.1, window: 1.2, vault: 1.2, aisle: 1, flyer: 1.3, roof: 1.6 },
  niche: { chapel: 0, roof: 0.9 },
  // A waved wall that leans too far goes down with the vault beside it, and the church stands on.
  aisle: { aisle: 0, window: 0.15 },
  ground: { pier: 0, arcade: 0.3, buttress: 0.5, triforium: 0.5, wall: 0.6, window: 0.7, vault: 0.7, aisle: 0.8, flyer: 0.6, roof: 1.1 },
}
/** The sets that belong to one place only, and what brings them down. Everything else is brought down wherever it stands. */
const FRONTS: PartId[] = ['tower', 'spire']
/** What stands over a crypt goes only where the ground opens under it. */
const OVER = ['crypt', 'fittings', 'clergy', 'sanctuary'], DIGS: PartId[] = ['crypt', 'footing']
const falls = (cause: PartId, part: Part, set: string) => {
  if (OVER.includes(set)) return DIGS.includes(cause) ? ORDER[cause][part] ?? 0.3 : undefined
  if (cause === 'crypt' || (cause === 'niche' && set !== 'apse')) return undefined
  if (cause === 'aisle' && set !== 'aisle') return undefined
  const front = set === 'west front', middle = set === 'crossing'
  if (front && !FRONTS.includes(cause)) return undefined
  // The needle over the crossing goes down with the crossing, and with nothing else.
  if (part === 'spire' && !front && !(middle && !FRONTS.includes(cause))) return undefined
  if (middle && part === 'spire' && cause !== 'crossing' && cause !== 'fleche') return 1.3
  if (middle && part === 'crossing' && !FRONTS.includes(cause) && cause !== 'crossing' && cause !== 'fleche') return 1.2
  // A dome goes down with the great piers, or by its own fault, and with nothing else.
  if (part === 'dome') return ORDER[cause].dome
  // The timbers and boards go down with the roof they carry.
  return ORDER[cause][part === 'stair' ? 'roof' : part]
}
/** How far from where it began a fall can reach, in metres. */
export const REACH: Partial<Record<PartId, number>> = { tower: 24, spire: 26, fleche: 13, dome: 13, footing: 30 }
export const BREAKS = ['frame', 'respond', 'corbelled respond', 'flyer', 'buttress', 'panel', 'aisle', 'centre', 'corner', 'corner panel', 'corner centre', 'tower panel', 'crossing', 'dome', 'dome side', 'apse', 'apse panel', 'apse corner', 'heights', 'west front', 'belfry', ...OVER]

/** Added to the kind of a stone that falls to the floor of a crypt and not to that of the church. */
export const DEEP = 4
/** Cuts a mesh into loose stones: triangles that share a cell of space move together. */
function shatter(src: THREE.BufferGeometry, delay: number, solid: boolean, cell = 0.9, pit?: (x: number, z: number) => number): Broken {
  // Long faces are broken up first, or they would fall as splinters.
  const g = new TessellateModifier(cell * 1.3, pit ? 14 : 6).modify(src.toNonIndexed()), P = g.attributes.position, n = P.count
  const ids = new Int32Array(n / 3), sums: number[][] = [], keys = new Map<number, Map<number, number>>(), A = P.array, mid = (t: number, k: number) => (A[t * 9 + k] + A[t * 9 + 3 + k] + A[t * 9 + 6 + k]) / 3
  for (let t = 0; t < n / 3; t++) {
    const x = mid(t, 0), y = mid(t, 1), z = mid(t, 2), plan = Math.floor(x / cell) * 1e6 + Math.floor(z / cell), level = Math.floor(y / (cell * 0.7))
    let column = keys.get(plan); if (!column) keys.set(plan, (column = new Map()))
    let id = column.get(level)
    if (id === undefined) { id = sums.length; column.set(level, id); sums.push([0, 0, 0, 0]) }
    const s = sums[id]; s[0] += x; s[1] += y; s[2] += z; s[3]++
    ids[t] = id
  }
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
  if (!src.boundingBox) src.computeBoundingBox()
  const { min, max } = src.boundingBox!, tall = Math.max(1, max.y - min.y)
  // Masonry comes down as blocks: each cell's skin shrinks away while a stone takes its place.
  const stones = solid ? sums.length : 0, m = n + stones * 36
  const grow = (name: 'position' | 'normal' | 'uv', size: number) => { const a = new Float32Array(m * size); a.set(g.attributes[name].array as Float32Array); return a }
  const pos = grow('position', 3), nor = grow('normal', 3), uv = grow('uv', 2), chunk = new Float32Array(m * 4), seed = new Float32Array(m * 4), kind = new Float32Array(m)
  // What a stone does is the same at each of its corners, so it is worked out once.
  const fate = new Float64Array(sums.length * 8)
  sums.forEach(([x, y, z, c], id) => { const cy = y / c; fate.set([x / c, cy, z / c, (pit?.(x / c, z / c) ?? 0) + delay + rnd(id, 9) * 0.45 + ((cy - min.y) / tall) * 0.35, rnd(id, 1), rnd(id, 2), rnd(id, 3), rnd(id, 4)], id * 8) })
  const tag = (i: number, id: number, k: number) => { for (let q = 0; q < 4; q++) { chunk[i * 4 + q] = fate[id * 8 + q]; seed[i * 4 + q] = fate[id * 8 + 4 + q] } kind[i] = pit ? k + DEEP : k }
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

const MASONRY = ['wall', 'dressed', 'shaft', 'stem', 'carved', 'cut', 'whole', 'web', 'paving', 'marble', 'dark', 'white', 'black']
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
  const { groups, plan } = build(d, scope, 1, false, !!belfry), crypt = scope === 'church' ? plan.crypt : null, hole = crypt && DIGS.includes(cause) ? sunk(crypt, plan) : null, out: Wreck = { stone: {}, glass: {}, transfer: [] }
  if (belfry && scope === 'church' && FRONTS.includes(cause)) groups.belfry = { pieces: piecesAtRest(buildBelfry(belfry, belfryTowers(d))), at: [] }
  for (const set of [...BREAKS, ...Object.keys(groups).filter(k => baseOf(k) !== k)]) {
    const base = baseOf(set), mine = groups[set]?.d ?? d
    // Bays with straight walls are not touched by a fault in the waves.
    if (cause === 'aisle' && /^aisle \d/.test(set)) continue
    // What will not move is left as it is.
    if (!groups[set] || !groups[set].pieces.some(p => set === 'belfry' || falls(cause, p.part, base) !== undefined)) continue
    const stone: { b: Broken; kind: number }[] = []
    // It opens in the west and runs towards the altar. What lies beyond the walls of the crypt never begins to fall.
    const pit = OVER.includes(base) && hole ? (x: number, z: number) => (within(hole, x, z) ? (crypt!.west - z) * 0.045 : 1e6) : undefined
    if (OVER.includes(base) && !pit) continue
    const over = (g: THREE.BufferGeometry) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (within(hole!, P.getX(i), P.getZ(i))) return true; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!; return hole!.some(([x, z]) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) }
    for (const p of groups[set].pieces) {
      const at = set === 'belfry' ? 0.2 : falls(cause, p.part, base), glass = p.finish === 'glass'
      const x = at === undefined || (pit && !over(p.geometry)) ? stand(p.geometry) : shatter(p.geometry, at, !glass && p.finish !== 'lead' && set !== 'belfry' && (!pit || MASONRY.includes(p.finish)), set === 'west front' ? 1.7 : 0.9, pit)
      if (glass) out.glass[set] = join([{ b: x, kind: codes[p.pane!] ?? 32 }], out); else stone.push({ b: x, kind: kindOf(mine, p.part, p.finish) })
    }
    out.stone[set] = join(stone, out)
  }
  return out
}
