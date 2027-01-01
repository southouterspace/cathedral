import * as THREE from 'three/webgpu'
import { LAYERS, type SurfaceId } from '../build/stone'
import type { MasonryDesign } from '../masonry/design'
import { isMasonry, tileOf } from '../masonry/paint'
import { crowd } from '../work/client'
import { SIZE, TILE, type Surface } from './surfaces'

/** All surfaces in two stacks, so that one material can dress the whole building. Neutral until they are painted. */
const stack = (texel: number[], srgb: boolean) => {
  const t = new THREE.DataArrayTexture(new Uint8Array(LAYERS.flatMap(() => texel)), 1, 1, LAYERS.length)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}
export const colourStack = stack([222, 219, 211, 230], true), normalStack = stack([128, 128, 255, 255], false)
let painted: Surface[] | null = null

let painting: Promise<void> | null = null
/** Paints every surface once, however many ask. */
export const paintSurfaces = () => (painting ??= paintAll().catch(e => { painting = null; throw e }))

async function paintAll() {
  painted = await crowd(LAYERS, (h, id) => h.run('surface', id))
  stackUp()
}
function stackUp() {
  const layer = SIZE * SIZE * 4
  for (const [t, key] of [[colourStack, 'colour'], [normalStack, 'normal']] as const) {
    const data = new Uint8Array(layer * LAYERS.length)
    painted!.forEach((s, i) => data.set(s[key], i * layer))
    t.dispose()
    t.image = { data, width: SIZE, height: SIZE, depth: LAYERS.length }
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  }
}

/** Paints the stone anew as it is now cut and laid, or in the plain way again. Gives the metres each picture covers. */
export async function repaint(m: MasonryDesign | null) {
  await paintSurfaces()
  const ids = LAYERS.filter(isMasonry), fresh = await crowd(ids, (h, id) => h.run('surface', id, m ?? undefined))
  ids.forEach((id, i) => { painted![LAYERS.indexOf(id)] = fresh[i]; across[id] = m ? tileOf(id, m) : TILE[id]; const f = flat.get(id); if (f) { f.map.dispose(); f.normalMap.dispose(); f.roughnessMap.dispose(); flat.delete(id) } })
  stackUp(); return across
}
/** Metres covered by each surface as it is painted now. */
const across: Record<SurfaceId, number> = { ...TILE }

const flat = new Map<SurfaceId, { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }>()
/** The same surface as three separate maps, which is what the renderer of stills reads. */
export async function flatSurface(id: SurfaceId) {
  await paintSurfaces()
  const hit = flat.get(id)
  if (hit) return hit
  const s = painted![LAYERS.indexOf(id)], n = SIZE * SIZE * 4, colour = new Uint8Array(s.colour), rough = new Uint8Array(n)
  for (let i = 0; i < n; i += 4) { rough[i] = rough[i + 3] = 255; rough[i + 1] = colour[i + 3]; colour[i + 3] = 255 }
  const tex = (data: Uint8Array<ArrayBuffer>, srgb = false) => {
    const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.repeat.set(1 / across[id], 1 / across[id]); t.needsUpdate = true
    return t
  }
  const out = { map: tex(colour, true), normalMap: tex(s.normal), roughnessMap: tex(rough) }
  flat.set(id, out)
  return out
}

/** Smooth noise that repeats every 8 units, in a small volume: far cheaper to read than to work out at every point. */
export function noiseVolume() {
  const N = 64, P = 8, data = new Uint8Array(N * N * N)
  const G = Float32Array.from({ length: P * P * P * 3 }, (_, i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 })
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a: number, b: number, t: number) => a + (b - a) * t
  const dot = (ix: number, iy: number, iz: number, x: number, y: number, z: number) => { const k = (((iz % P) * P + (iy % P)) * P + (ix % P)) * 3; return (G[k] * x + G[k + 1] * y + G[k + 2] * z) / (Math.hypot(G[k], G[k + 1], G[k + 2]) || 1) }
  for (let k = 0, i = 0; k < N; k++) for (let j = 0; j < N; j++) for (let l = 0; l < N; l++, i++) {
    const x = (l * P) / N, y = (j * P) / N, z = (k * P) / N, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = fade(a), v = fade(b), w = fade(c)
    const n = mix(mix(mix(dot(X, Y, Z, a, b, c), dot(X + 1, Y, Z, a - 1, b, c), u), mix(dot(X, Y + 1, Z, a, b - 1, c), dot(X + 1, Y + 1, Z, a - 1, b - 1, c), u), v),
      mix(mix(dot(X, Y, Z + 1, a, b, c - 1), dot(X + 1, Y, Z + 1, a - 1, b, c - 1), u), mix(dot(X, Y + 1, Z + 1, a, b - 1, c - 1), dot(X + 1, Y + 1, Z + 1, a - 1, b - 1, c - 1), u), v), w)
    data[i] = Math.max(0, Math.min(255, (n * 1.2 * 0.5 + 0.5) * 255))
  }
  const t = new THREE.Data3DTexture(data, N, N, N)
  t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}
