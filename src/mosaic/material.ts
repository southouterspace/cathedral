import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { JOINT_COLOUR, REACH, type Hand } from './bake'
import { CELL, type Laid } from './lay'
import type { Slabs } from './floors'
import { electric } from '../lighting/light'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, abs, cameraPosition, clamp, cos, cubeTexture, dot, float, floor, fract, fwidth, getParallaxCorrectNormal, max, min, mix, mod, normalMap, normalWorld, positionWorld, reflect, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4, ivec2 } = TSL as unknown as Record<string, N>

/** What the gold and glass reflect: one small picture of the room, taken when its light has settled. */
export class Room {
  private blank = new THREE.CubeTexture([])
  map: N
  /** 0 until the picture is taken, when a plain warm light stands in for it. */
  ready: N = uniform(0)
  size: N = uniform(new THREE.Vector3(30, 30, 100)); at: N = uniform(new THREE.Vector3())
  /** Strength of the light that stands in for the picture. */
  glow: N = uniform(0.35)
  levels: N = uniform(5)
  private maker?: THREE.PMREMGenerator
  private target?: THREE.RenderTarget
  constructor() {
    const px = () => { const d = new THREE.DataTexture(new Uint8Array([90, 80, 66, 255]), 1, 1); d.needsUpdate = true; return d }
    this.blank = new THREE.CubeTexture(Array.from({ length: 6 }, px) as never); this.blank.needsUpdate = true
    this.map = cubeTexture(this.blank)
  }
  take(renderer: THREE.WebGPURenderer, scene: THREE.Scene, eye: THREE.Vector3, box: THREE.Box3) {
    this.maker ??= new THREE.PMREMGenerator(renderer as never)
    const next = this.maker.fromScene(scene as never, 0, 0.1, 400, { size: 128, position: eye } as never) as THREE.RenderTarget
    this.map.value = next.texture; this.levels.value = Math.max(1, (next.texture.mipmaps?.length ?? 6) - 1)
    box.getSize(this.size.value); box.getCenter(this.at.value); this.ready.value = 1
    const old = this.target; this.target = next; if (old) setTimeout(() => old.dispose(), 500)
  }
  dispose() { this.target?.dispose(); this.maker?.dispose(); this.blank.dispose() }
}

const tex = (data: Uint8Array<ArrayBuffer>, w: number, h: number, o: { srgb?: boolean; near?: boolean; repeat?: boolean }) => {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
  t.magFilter = o.near ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = o.near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !o.near
  if (!o.near) t.anisotropy = 8
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (o.srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

/** What light does on gold leaf and glass: the room in a slightly crooked mirror. */
const shine = (room: Room, colour: N, gold: N, glass: N, rough: N) => Fn(() => {
  const view = positionWorld.sub(cameraPosition).normalize(), n = normalWorld.normalize(), r = reflect(view, n)
  const mirror = room.map.sample(getParallaxCorrectNormal(r, room.size, room.at)).level(rough.sqrt().mul(room.levels)).rgb
  const seen = mix(vec3(1, 0.93, 0.8).mul(room.glow), mirror, room.ready)
  const f = float(1).sub(max(dot(view.negate(), n), 0)).pow(5)
  return seen.mul(mix(vec3(glass.mul(0.045).add(f.mul(glass).mul(0.5))), colour.add(f.mul(0.4)).min(1), gold))
})()

/** The maps of one piece of laid work, which a mesh carries in its `userData.wear` together with its joints and lean. */
export interface Dress { place: THREE.DataTexture; colour: THREE.DataTexture; size: THREE.Vector4; slabs: boolean; dispose(): void }
export interface Wear { dress: Dress; joint: number; lean: number }
export const wear = (dress: Dress, hand: Hand): Wear => ({ dress, joint: hand.joint, lean: Math.sin((hand.tilt * Math.PI) / 180) })
const clad = (place: THREE.DataTexture, colour: THREE.DataTexture, size: THREE.Vector4, slabs: boolean): Dress => ({ place, colour, size, slabs, dispose: () => { place.dispose(); colour.dispose() } })
export const tesseraDress = (m: Laid) => clad(tex(m.place, m.cols, m.rows, { near: true }), tex(m.colour, m.cols, m.rows, { srgb: true }), new THREE.Vector4(m.cols, m.rows, m.cell, 0), false)
export const slabDress = (s: Slabs) => clad(tex(s.normal, s.w, s.h, { repeat: true }), tex(s.colour, s.w, s.h, { srgb: true, repeat: true }), new THREE.Vector4(s.width, s.height, 1, 0), true)

/**
 * The values one mesh wears. All meshes share one material, whose shader is therefore built only once: a new mosaic costs
 * no more than sending its maps. Whatever differs is put in place just before each mesh is drawn.
 */
function worn(near: boolean) {
  const empty = tex(new Uint8Array(16), 2, 2, { near, repeat: !near }), paint = tex(new Uint8Array(16), 2, 2, { srgb: true, repeat: !near }), place = texture(empty) as N, colour = texture(paint) as N
  const size = uniform(new THREE.Vector4(1, 1, 1, 0)).onObjectUpdate(({ object }: { object: THREE.Mesh }) => { const w = object.userData.wear as Wear; place.value = w.dress.place; colour.value = w.dress.colour; return w.dress.size })
  const hand = (k: 'joint' | 'lean') => (uniform(0) as N).onObjectUpdate(({ object }: { object: THREE.Mesh }) => (object.userData.wear as Wear)[k])
  return { place, colour, size, hand, blank: clad(empty, paint, new THREE.Vector4(1, 1, 1, 0), !near) }
}
export interface Look { mat: THREE.MeshStandardNodeMaterial; /** Maps of next to nothing, for when there are none. */ blank: Dress; dispose(): void }

export function tesseraMaterial(room: Room): Look {
  const { place, colour, size: all, hand, blank } = worn(true), size = all.xy, span = all.z, half = 0.5 / CELL
  const mat = new THREE.MeshStandardNodeMaterial() as N
  const g = uv().div(span).toVar(), foot = max(fwidth(g).x, fwidth(g).y).mul(CELL).toVar()
  /** 1 close to, where every stone is drawn; 0 far off, where they run together. */
  const close = smoothstep(0.85, 0.3, foot).toVar()
  // The stone under this point: its cell, how far in from the joint, and which side is nearest.
  const stone = Fn(() => {
    const out = vec4(-1, 0, 0, 0).toVar()
    If(close.greaterThan(0), () => {
      const c = floor(g).toConst(), f1 = float(9).toVar(), f2 = float(9).toVar(), side = vec2(0).toVar(), id = float(-1).toVar()
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        if (Math.abs(a) + Math.abs(b) === 4) continue
        const q = c.add(vec2(a, b)).toConst(), p = place.load(ivec2(q)).toConst()
        const real = p.w.greaterThan(0).and(q.x.greaterThanEqual(0)).and(q.y.greaterThanEqual(0)).and(q.x.lessThan(size.x)).and(q.y.lessThan(size.y))
        If(real, () => {
          const d = g.sub(q).sub(p.xy.mul(2).sub(0.5)).toConst(), t = p.z.mul(Math.PI).toConst(), co = cos(t).toConst(), si = sin(t).toConst()
          const e = vec2(d.x.mul(co).add(d.y.mul(si)).div(p.w.mul(1.5).add(0.25)), d.y.mul(co).sub(d.x.mul(si))).div(half).toConst(), k = max(abs(e.x), abs(e.y)).toConst()
          If(k.lessThan(f1), () => {
            f2.assign(f1); f1.assign(k); id.assign(q.y.mul(size.x).add(q.x))
            side.assign(abs(e.x).greaterThan(abs(e.y)).select(vec2(co, si).mul(e.x.sign()), vec2(si.negate(), co).mul(e.y.sign())))
          }).ElseIf(k.lessThan(f2), () => { f2.assign(k) })
        })
      }
      out.assign(vec4(id, min(f2.sub(f1).mul(0.5), float(REACH).sub(f1)), side))
    })
    return out
  })().toVar()
  const joint = hand('joint'), lean = hand('lean')
  const inner = stone.y.sub(joint).toVar(), body = clamp(inner.div(max(0.08, foot.mul(2))).add(0.5), 0, 1).toVar()
  const cell = vec2(mod(stone.x, size.x), floor(stone.x.div(size.x))).toVar()
  const far = colour.sample(uv().div(size.mul(span))).toVar(), own = stone.x.lessThan(0).select(far, colour.load(ivec2(max(cell, 0)))).toVar()
  const mortar = new THREE.Color().setRGB(...(JOINT_COLOUR.map(v => v / 255) as [number, number, number]), THREE.SRGBColorSpace)
  const paint = mix(far, own, close).toVar(), solid = mix(float(0.88), body, close).toVar()
  const gold = smoothstep(0.6, 0.9, paint.a).mul(solid).toVar(), glass = smoothstep(0.1, 0.42, paint.a).mul(solid).toVar()
  const edge = smoothstep(0, 0.12, inner).mul(0.3).add(0.7)
  const albedo = mix(vec3(mortar.r, mortar.g, mortar.b).mul(0.45), paint.rgb.mul(mix(float(1), edge, close)), solid).toVar()
  const h1 = fract(cell.x.mul(0.1031).add(cell.y.mul(0.0973)).add(0.137)), h2 = fract(h1.mul(h1.add(33.33)).mul(17.13)), h3 = fract(h1.add(h2).mul(43.17).mul(h2.add(1.7)))
  // From far off a stone is smaller than a pixel, but a wall of gold still breaks into glints. Clumps of stones, always a pixel
  // or two wide, lean as one; two sizes are blended so that none is seen to change.
  const step = foot.mul(1.2).max(1).log2(), size0 = floor(step), clump = (o: number) => { const p = g.mul(CELL).div(size0.add(o).exp2()), row = floor(p.y), q = vec2(floor(p.x.add(fract(row.mul(0.618)))), row), a = fract(q.x.mul(0.1031).add(q.y.mul(0.0973)).add(0.319)), b = fract(a.mul(a.add(33.33)).mul(17.13)); const v = vec2(b, fract(a.add(b).mul(43.17).mul(b.add(1.7)))).mul(2).sub(1); return v.mul(abs(v).mul(0.7).add(0.3)) }
  const flock = mix(clump(0), clump(1), fract(step)).mul(lean).mul(float(1).sub(close))
  // No plasterer's wall is flat: slow waves let the light wander over it.
  const m2 = uv(), wave = vec2(sin(m2.x.mul(5.1).add(sin(m2.y.mul(2.7)).mul(2.3))), sin(m2.y.mul(4.3).add(sin(m2.x.mul(3.1)).mul(2.1)))).mul(0.035)
  const bevel = float(1).sub(clamp(inner.div(0.14), 0, 1)).mul(0.35), bend = vec2(h2, h3).mul(2).sub(1).mul(lean).add(stone.zw.mul(bevel)).mul(body).mul(close).add(flock).add(wave.mul(solid)).toVar()
  const normal = normalMap(vec3(bend, float(1)).normalize().mul(0.5).add(0.5))
  // What the clumps cannot show of their leaning makes the gold softer instead.
  const rough = mix(float(0.92), mix(mix(float(0.62), float(0.26), glass), h2.mul(h3).mul(0.3).mul(close).add(0.13), gold), solid).add(lean.mul(float(1).sub(close)).mul(0.7)).min(1).toVar()
  mat.colorNode = albedo; mat.roughnessNode = rough; mat.metalnessNode = gold; mat.normalNode = normal
  mat.emissiveNode = shine(room, albedo, gold, glass.sub(gold).max(0), rough)
  if (electric) mat.emissiveNode = mat.emissiveNode.add(electric.glow(albedo, positionWorld, normalWorld))
  mat.side = THREE.FrontSide
  return { mat, blank, dispose: () => { blank.dispose(); mat.dispose() } }
}

/** Floors of cut stone, whose pieces are few and large enough to be painted as they are. */
export function slabMaterial(room: Room): Look {
  const { place: bump, colour: map, size, blank } = worn(false), mat = new THREE.MeshStandardNodeMaterial() as N
  const at = uv().div(size.xy), t = map.sample(at).toVar(), normal = normalMap(bump.sample(at))
  mat.colorNode = t.rgb; mat.roughnessNode = t.a; mat.normalNode = normal
  mat.emissiveNode = shine(room, t.rgb, float(0), smoothstep(0.55, 0.2, t.a), t.a)
  if (electric) mat.emissiveNode = mat.emissiveNode.add(electric.glow(t.rgb, positionWorld, normalWorld))
  return { mat, blank, dispose: () => { blank.dispose(); mat.dispose() } }
}
