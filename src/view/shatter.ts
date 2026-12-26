import * as THREE from 'three/webgpu'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import type { PartId } from '../structure/analyse'
import type { Part } from '../build/bay'

/** What loses its support when a part gives way, and how long after the first crack it goes. */
const ORDER: Record<PartId, Partial<Record<Part, number>>> = {
  vault: { vault: 0, roof: 0.9 },
  flyer: { flyer: 0, wall: 0.9, window: 1, vault: 1.1, triforium: 1.5, roof: 1.3 },
  buttress: { buttress: 0, flyer: 0.4, vault: 1.1, wall: 1.3, window: 1.4, aisle: 0.8, roof: 1.5, triforium: 1.8 },
  wall: { wall: 0, window: 0.1, vault: 0.5, flyer: 0.6, roof: 0.7, triforium: 0.9 },
  pier: { pier: 0, arcade: 0.25, triforium: 0.4, wall: 0.5, window: 0.6, vault: 0.55, aisle: 0.7, flyer: 0.9, roof: 1 },
  ground: { pier: 0, arcade: 0.3, buttress: 0.5, triforium: 0.5, wall: 0.6, window: 0.7, vault: 0.7, aisle: 0.8, flyer: 0.6, roof: 1.1 },
}
export const falls = (cause: PartId, part: Part) => ORDER[cause][part]

/** Cuts a mesh into loose stones: triangles that share a cell of space move together. */
export function shatter(src: THREE.BufferGeometry, delay: number, solid: boolean, cell = 0.9) {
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
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  out.setAttribute('chunk', new THREE.BufferAttribute(chunk, 4)); out.setAttribute('chunkSeed', new THREE.BufferAttribute(seed, 4)); out.setAttribute('chunkKind', new THREE.BufferAttribute(kind, 1))
  g.dispose()
  return out
}
