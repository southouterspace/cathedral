import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { MATERIALS } from '../structure/materials'
import { noiseVolume } from './textures'

/** Finishes a statue can wear. Painted stone is what the portals wore when they were new; time has since taken the colour. */
export const FINISHES = ['limestone', 'paintedStone', 'marble', 'alabaster', 'bronze', 'oak', 'paintedWood', 'gildedWood'] as const
export type StatueFinish = (typeof FINISHES)[number]
export const FINISH_NAMES: Record<StatueFinish, string> = {
  limestone: 'Limestone', paintedStone: 'Painted limestone', marble: 'White marble', alabaster: 'Alabaster', bronze: 'Bronze', oak: 'Carved oak', paintedWood: 'Painted wood', gildedWood: 'Gilded wood',
}
/** The parts of a figure, in the order the model files number them (tools/statues/build.mjs). */
export const REGIONS = ['skin', 'hair', 'tunic', 'mantle', 'lining', 'gold', 'silver', 'stone', 'wood', 'leather', 'white', 'red', 'blue', 'eyewhite', 'iris', 'lips'] as const
export type Region = (typeof REGIONS)[number]
/** Colours for the painted finishes, as CSS colours. Anything left out keeps the default. */
export type Paint = Partial<Record<Region, string>>
/** The pigments a workshop had to hand: ochres, lead white, vermilion, azurite, verdigris, and leaf. */
export const PIGMENTS: Record<Region, string> = {
  skin: '#dfb394', hair: '#6b4a30', tunic: '#2f5488', mantle: '#a8372b', lining: '#d9c9a0', gold: '#e0ac4a', silver: '#c9ccce', stone: '#c9bda3',
  wood: '#7a5433', leather: '#6e3526', white: '#e9e2d1', red: '#a82c22', blue: '#2a4f8e', eyewhite: '#e6ddcd', iris: '#3b2a1e', lips: '#b5665a',
}
const isLeaf = (r: Region) => r === 'gold' || r === 'silver'

/** The walls multiply the quarry's tone by their painted surface, so a statue must be as much darker to stand among them. */
const LIMESTONE = '#' + new THREE.Color(MATERIALS.limestone.tone).multiplyScalar(0.6).getHexString()

interface Body { base: string; deep: string; crust: string; rough: number; metal: number; grain: number; veins: number }
/** base: fresh surface; deep: what light becomes in the hollows; crust: what age leaves there. */
const BODY: Record<'limestone' | 'marble' | 'alabaster' | 'bronze' | 'oak' | 'gilded', Body> = {
  limestone: { base: LIMESTONE, deep: '#8a7350', crust: '#3a342c', rough: 0.9, metal: 0, grain: 1, veins: 0 },
  marble: { base: '#efebe3', deep: '#d8c6ac', crust: '#7a6c58', rough: 0.36, metal: 0, grain: 0.3, veins: 0.35 },
  alabaster: { base: '#f0e2c8', deep: '#e0a765', crust: '#7d5c3a', rough: 0.3, metal: 0, grain: 0.2, veins: 0.4 },
  bronze: { base: '#b07a40', deep: '#4a2f1a', crust: '#4f8271', rough: 0.36, metal: 1, grain: 0.35, veins: 0 },
  oak: { base: '#96704a', deep: '#4c321d', crust: '#241a12', rough: 0.62, metal: 0, grain: 0.7, veins: 0 },
  gilded: { base: '#e3ae4e', deep: '#a8642a', crust: '#4a2c1c', rough: 0.3, metal: 1, grain: 0.3, veins: 0 },
}
const bodyOf = (f: StatueFinish) => BODY[f === 'paintedStone' ? 'limestone' : f === 'paintedWood' ? 'oak' : f === 'gildedWood' ? 'gilded' : f]
const painted = (f: StatueFinish) => f === 'paintedStone' || f === 'paintedWood'

// The shading language's typings fight long expressions, so nodes are left untyped in this file.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { abs, attribute, float, floor, max, mix, normalGeometry, positionGeometry, round, sin, smoothstep, texture3D, transformNormalToView, uniform, uniformArray, varying, vec3 } = TSL as unknown as Record<string, N>
const colour = (c: string): N => { const k = new THREE.Color(c); return vec3(k.r, k.g, k.b) }

let volume: THREE.Data3DTexture | null = null
const noise = (p: N, scale: number): N => texture3D((volume ??= noiseVolume()), p.mul(scale / 8), 0).r.mul(2).sub(1)

export interface StatueLook { age?: number; paint?: Paint }
export type StatueMaterial = THREE.MeshStandardNodeMaterial & { setAge(age: number): void }
const made = new Map<string, StatueMaterial>()

/**
 * A lit material for geometry from loadStatue. `age` runs from 0, fresh from the workshop, to 1, eight centuries of weather, candle smoke and hands.
 * Materials are shared: the same finish, age and paint give the same one, so do not dispose of it with a single statue.
 */
export function statueMaterial(finish: StatueFinish, { age = 0.45, paint = {} }: StatueLook = {}): StatueMaterial {
  const key = JSON.stringify([finish, age, Object.entries(paint).sort()]), hit = made.get(key)
  if (hit) return hit
  const mat = new THREE.MeshStandardNodeMaterial() as N, B = bodyOf(finish), old = uniform(age)
  const carve = varying(attribute('_carve', 'vec4')), near = carve.x, sky = carve.y, region = round(carve.z.mul(255)).toInt(), p = positionGeometry
  const hollow = near.oneMinus(), up = normalGeometry.y
  const broad = noise(p, 3.1), mid = noise(p.add(3.7), 14), fine = noise(p.add(1.3), 70), speck = noise(p.add(5.1), 230)
  const veins = B.veins ? smoothstep(0.86, 1, sin(p.x.mul(7).add(p.y.mul(4)).add(broad.mul(7)).add(mid.mul(2.2)).add(fine.mul(0.5))).abs()).mul(mid.mul(1.4).add(0.55).clamp(0, 1)).mul(B.veins) : float(0)
  const ring = finish === 'oak' || finish === 'paintedWood' || finish === 'gildedWood' ? sin(p.x.mul(190).add(noise(p.mul(vec3(1, 0.12, 1)), 9).mul(16))).mul(0.5).add(0.5) : float(0)

  // The bare body: its own grain, deeper in the hollows, and what age leaves on it.
  const grain = fine.mul(0.05).add(speck.mul(0.05)).add(mid.mul(0.04)).add(broad.mul(0.04)).mul(B.grain).add(1)
  let bare: N = mix(colour(B.base), colour(B.deep), smoothstep(0.12, 0.85, hollow).mul(0.62)).mul(grain)
  if (B.veins) bare = mix(bare, colour(finish === 'marble' ? '#8d8a88' : '#c07a34'), veins)
  if (finish === 'oak') bare = bare.mul(mix(0.8, 1.06, ring))
  // Rain washes what faces the sky; soot and dust stay where it cannot reach.
  const shelter = hollow.mul(0.75).add(sky.oneMinus().mul(0.45)).add(mid.mul(0.22)).add(broad.mul(0.16)).sub(up.max(0).mul(0.16))
  const crust = smoothstep(0.22, 0.70, shelter).mul(old)
  let rough: N = float(B.rough).add(fine.mul(0.05)), metal: N = float(B.metal)
  let col: N
  if (finish === 'bronze') {
    // Patina creeps out of the hollows and down from the shoulders; hands and hems stay bright.
    const patina = smoothstep(0.62, 0.30, near.add(mid.mul(0.22)).add(broad.mul(0.25)).sub(old.mul(0.34)).add(0.1)).mul(old.mul(1.6).min(1))
    col = mix(bare.mul(mix(1, 0.6, old)), colour(B.crust).mul(mid.mul(0.25).add(0.9)), patina)
    metal = mix(1, 0.12, patina); rough = mix(rough.add(old.mul(0.12)), 0.82, patina)
  } else col = mix(bare, colour(B.crust), crust.mul(finish === 'marble' || finish === 'alabaster' ? 0.55 : 0.8))

  if (finish === 'gildedWood') {
    // Leaf over red bole: it wears through first on the edges. Flesh is painted, not gilded.
    const worn = smoothstep(0.16, 0.42, mid.mul(0.6).add(fine.mul(0.45)).add(near.sub(0.75).mul(0.5)).add(old.sub(0.62).mul(0.7))).mul(old.mul(2).min(1))
    col = mix(col, colour('#7d2f1d'), worn); metal = worn.oneMinus().mul(crust.mul(0.7).oneMinus()); rough = mix(rough.add(crust.mul(0.4)), 0.7, worn)
  } else if (finish === 'marble' || finish === 'alabaster') rough = rough.add(old.mul(0.22)).add(crust.mul(0.2))

  if (painted(finish) || finish === 'gildedWood') {
    const tones: N = uniformArray(REGIONS.map(r => new THREE.Color(paint[r] ?? PIGMENTS[r])), 'color'), leafs: N = uniformArray(REGIONS.map(r => (isLeaf(r) ? 1 : 0)), 'float')
    const flesh = uniformArray(REGIONS.map(r => (finish !== 'gildedWood' || ['skin', 'eyewhite', 'iris', 'lips', 'hair'].includes(r) ? 1 : 0)), 'float').element(region)
    const leaf = leafs.element(region), tone = tones.element(region), fade = old.mul(0.3)
    const grey = tone.x.mul(0.3).add(tone.y.mul(0.55)).add(tone.z.mul(0.15)), blush = region.equal(0).select(smoothstep(0.25, 0.75, hollow).mul(0.35), float(0))
    let coat: N = mix(tone, vec3(grey).mul(vec3(1.05, 1, 0.92)), fade).mul(fine.mul(0.05).add(mid.mul(0.07)).add(1)).mul(mix(1, 0.62, smoothstep(0.2, 0.9, hollow)))
    coat = mix(coat, colour('#b9604a'), blush)
    coat = mix(coat, colour('#2b241d'), crust.mul(0.62))
    // Paint lets go in islands, showing a rim of white ground before the bare body.
    const loose = mid.mul(0.62).add(broad.mul(0.5)).add(fine.mul(0.22)).add(near.sub(0.7).mul(0.25)).add(old.mul(finish === 'paintedStone' ? 1.15 : 0.8).sub(0.86))
    const kept = finish === 'gildedWood' ? flesh : smoothstep(0.085, 0.06, loose), ground = smoothstep(0.0, 0.03, loose).mul(finish === 'gildedWood' ? 0 : 1)
    coat = mix(coat, colour('#e2d8c2').mul(mix(1, 0.75, crust)), ground)
    const shine = leaf.mul(ground.oneMinus()).mul(crust.mul(0.6).oneMinus())
    col = mix(col, coat, kept)
    metal = mix(metal, shine, kept)
    rough = mix(rough, mix(float(0.58).add(fine.mul(0.06)).add(old.mul(0.2)), 0.34, shine), kept)
  }
  mat.colorNode = max(col, 0.001)
  mat.roughnessNode = rough.clamp(0.12, 1)
  mat.metalnessNode = metal.clamp(0, 1)
  // Tooth of the surface: fine pits, or the long grain of wood, from the slope of the same noise.
  const e = 0.0022, tooth = (q: N): N => noise(q.add(1.3), 70).mul(0.7).add(noise(q.add(5.1), 230).mul(0.35)), here = tooth(p)
  const slope = vec3(tooth(p.add(vec3(e, 0, 0))).sub(here), tooth(p.add(vec3(0, e, 0))).sub(here), tooth(p.add(vec3(0, 0, e))).sub(here))
  mat.normalNode = transformNormalToView(normalGeometry.sub(slope.mul(old.mul(0.35).add(0.12).mul(B.grain))).normalize())
  mat.aoNode = mix(0.35, 1, sky).mul(mix(0.55, 1, near))
  mat.setAge = (a: number) => { old.value = a }
  made.set(key, mat)
  return mat
}

/** For the path-traced still, which reads plain materials only: the same look baked into vertex colours. */
export function stillStatue(geometry: THREE.BufferGeometry, finish: StatueFinish, { age = 0.45, paint = {} }: StatueLook = {}): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const B = bodyOf(finish), carve = geometry.getAttribute('_carve'), n = carve.count, out = new Float32Array(n * 3), c = new THREE.Color(), base = new THREE.Color(B.base), deep = new THREE.Color(B.deep), crust = new THREE.Color(B.crust)
  const tones = REGIONS.map(r => new THREE.Color(paint[r] ?? PIGMENTS[r]))
  for (let i = 0; i < n; i++) {
    const hollow = 1 - carve.getX(i), region = Math.round(carve.getZ(i) * 255), shelter = hollow * 0.75 + (1 - carve.getY(i)) * 0.45, t = Math.min(1, Math.max(0, (shelter - 0.22) / 0.48))
    const coat = painted(finish) || (finish === 'gildedWood' && ['skin', 'eyewhite', 'iris', 'lips', 'hair'].includes(REGIONS[region]))
    if (coat) c.copy(tones[region]).multiplyScalar(1 - 0.35 * hollow); else c.copy(base).lerp(deep, Math.min(1, hollow) * 0.55)
    c.lerp(crust, t * t * (3 - 2 * t) * age * 0.7)
    out.set([c.r, c.g, c.b], i * 3)
  }
  const g = geometry.clone()
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  return { geometry: g, material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: Math.min(1, B.rough + age * 0.15), metalness: painted(finish) ? 0 : B.metal * (1 - age * 0.35) }) }
}
