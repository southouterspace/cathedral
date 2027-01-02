import * as THREE from 'three/webgpu'
import { LAYERS, type SurfaceId } from '../build/stone'
import type { MasonryDesign } from '../masonry/design'
import { isMasonry, tileOf } from '../masonry/paint'
import { NOISE, noiseData } from '../masonry/grain'
import type { Grained } from '../masonry/grained'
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
  ids.forEach((id, i) => { painted![LAYERS.indexOf(id)] = fresh[i]; across[id] = m ? tileOf(id, m) : TILE[id]; for (const [k, f] of flat) if (k.split(' ')[0] === id) { f.map.dispose(); f.normalMap.dispose(); f.roughnessMap.dispose(); flat.delete(k) } })
  stackUp(); return across
}
/** Metres covered by each surface as it is painted now. */
const across: Record<SurfaceId, number> = { ...TILE }

const flat = new Map<string, { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }>()
/** The same surface as three separate maps, which is what the renderer of stills reads. */
export async function flatSurface(id: SurfaceId, stone?: Grained & { key: string }) {
  await paintSurfaces()
  const key = stone ? `${id} ${stone.key}` : id, hit = flat.get(key)
  if (hit) return hit
  const s = painted![LAYERS.indexOf(id)], n = SIZE * SIZE * 4, colour = stone ? await crowd([0], h => h.run('grained', s, across[id], stone, id)).then(r => r[0]) : new Uint8Array(s.colour), rough = new Uint8Array(n)
  for (let i = 0; i < n; i += 4) { rough[i] = rough[i + 3] = 255; rough[i + 1] = colour[i + 3]; colour[i + 3] = 255 }
  const tex = (data: Uint8Array<ArrayBuffer>, srgb = false) => {
    const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.repeat.set(1 / across[id], 1 / across[id]); t.needsUpdate = true
    return t
  }
  const out = { map: tex(colour, true), normalMap: tex(s.normal), roughnessMap: tex(rough) }
  flat.set(key, out)
  return out
}

/** The noise that stains the walls and draws the veins. */
export function noiseVolume() {
  const t = new THREE.Data3DTexture(noiseData(), NOISE, NOISE, NOISE)
  t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}
