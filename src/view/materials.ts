import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import type { Finish, Part } from '../build/bay'
import type { TraceryPlan } from '../build/shapes'
import type { BayDesign, Dims } from '../model/params'
import { MATERIALS } from '../structure/materials'
import { surface, surfaceFor } from './textures'

// The shading language's typings fight long expressions, so nodes are left untyped in this file.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, attribute, cameraPosition, cos, cross, dot, float, frontFacing, fract, materialColor, max, min, mix, mx_noise_float, normalView, positionLocal, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } = TSL as unknown as Record<string, N>

/** The windows as the sun sees them. Any point indoors can ask what colour the light has when it arrives. */
export class GlassLight {
  sun: N = uniform(new THREE.Vector3(0.5, 0.5, 0.5))
  sunColor: N = uniform(new THREE.Color(1, 1, 1))
  sky: N = uniform(1)
  /** 1 while bounced light is being gathered. */
  gathering: N = uniform(0)
  /** x: half width, y: sill, z: height, w: plane. */
  high: N = uniform(new THREE.Vector4()); low: N = uniform(new THREE.Vector4()); end: N = uniform(new THREE.Vector4())
  /** x: bay length, y: offset of a bay centre from the origin, z: 1 when the ends are closed, w: half length of the building. */
  bay: N = uniform(new THREE.Vector4(8, 0, 1, 8))
  blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  highTex: N = texture(this.blank); lowTex: N = texture(this.blank); endTex: N = texture(this.blank)

  setWindows(g: Dims, high: TraceryPlan, low: TraceryPlan, end: TraceryPlan, bays: number) {
    const v = (p: TraceryPlan, plane: number) => new THREE.Vector4(p.half, p.sill, p.spring + p.rise - p.sill, plane)
    this.high.value.copy(v(high, g.a)); this.low.value.copy(v(low, g.outer)); this.end.value.copy(v(end, (bays * g.L) / 2 + 0.7))
    this.bay.value.set(g.L, bays % 2 ? 0 : g.L / 2, bays > 1 ? 1 : 0, (bays * g.L) / 2)
  }

  /** Tint of sunlight arriving at p. `soft` adds mip levels, for haze in the air. */
  tint = (p: N, soft = 0): N => {
    const one = (tex: N, win: N, repeat: boolean, axis: 'x' | 'z') => Fn(() => {
      const s = this.sun, out = vec3(1).toVar(), d = s[axis], side = d.sign()
      const t = side.mul(win.w).sub(p[axis]).div(d.abs().max(1e-4).mul(side)).toConst()
      If(t.greaterThan(0.02), () => {
        const h = p.add(s.mul(t)).toConst(), along = repeat ? fract(h.z.sub(this.bay.y).div(this.bay.x).add(0.5)).sub(0.5).mul(this.bay.x).mul(side) : h.x
        const uv = vec2(along.add(win.x).div(win.x.mul(2)), h.y.sub(win.y).div(win.z)).toConst()
        const inside = uv.x.greaterThan(0).and(uv.x.lessThan(1)).and(uv.y.greaterThan(0)).and(uv.y.lessThan(1)).and(repeat ? h.z.abs().lessThan(this.bay.w) : h.y.greaterThan(0))
        // The sun is half a degree wide, so a pattern blurs as it travels.
        const lod = t.mul(0.012).div(win.x.mul(2).div(512)).max(1).log2().add(soft)
        If(inside, () => { out.assign(tex.sample(uv).level(lod).rgb.mul(0.95).add(0.012)) })
      })
      return out
    })()
    return one(this.highTex, this.high, true, 'x').mul(one(this.lowTex, this.low, true, 'x')).mul(mix(vec3(1), one(this.endTex, this.end, false, 'z'), this.bay.z))
  }
}

/** Shared by every material while the building falls. */
export const fall = { time: uniform(0) as N, on: uniform(0) as N }

/** Moves each stone as a body: it waits, drops, tumbles and comes to rest in the heap. */
const falling = Fn(() => {
  const c = attribute('chunk', 'vec4'), r = attribute('chunkSeed', 'vec4'), kind = attribute('chunkKind', 'float')
  const t = max(fall.time.sub(c.w), 0), rest = r.w.mul(2.2).add(0.15)
  const drop = min(t.mul(t).mul(4.9), max(c.y.sub(rest), 0)), land = max(c.y.sub(rest), 0).div(4.9).sqrt()
  const air = min(t, land), spin = air.mul(r.z.mul(2.2).add(0.4))
  const axis = vec3(r.x.sub(0.5), 0.15, r.y.sub(0.5)).normalize(), loose = smoothstep(0, 0.22, t)
  const size = kind.lessThan(0.5).select(float(1), kind.lessThan(1.5).select(loose.oneMinus(), loose)), q = positionLocal.sub(c.xyz).mul(size)
  const turned = q.mul(cos(spin)).add(cross(axis, q).mul(sin(spin))).add(axis.mul(dot(axis, q)).mul(cos(spin).oneMinus()))
  const drift = vec3(r.x.sub(0.5).mul(2.4), 0, r.y.sub(0.5).mul(2.4)).mul(air)
  return c.xyz.add(turned).add(drift).sub(vec3(0, drop, 0))
})

export interface Look { live: THREE.Material; collapse: THREE.Material; still: THREE.Material }

export const STATUS_COLOR = { stands: '#6fb58a', risk: '#e0a63c', fails: '#e2523f' } as const

export class Materials {
  glass = new GlassLight()
  private cache = new Map<string, Look>()
  private tints = new Map<Part, { color: N; amount: N }>()
  private draws = new Map<string, THREE.MeshBasicNodeMaterial>()
  /** The drawing keeps only what lies beyond this plane: dot(n, p) > w. */
  cut: N = uniform(new THREE.Vector4(0, 0, 1, -1e6))
  slab: N = uniform(new THREE.Vector4(0, 0, 1, 1e6))

  mark(part: Part) {
    let t = this.tints.get(part)
    if (!t) this.tints.set(part, (t = { color: uniform(new THREE.Color('#e2523f')), amount: uniform(0) }))
    return t
  }

  stoneOf(d: BayDesign, part: Part) {
    return part === 'pier' || part === 'arcade' ? d.pierStone : part === 'vault' ? d.vaultStone : part === 'buttress' || part === 'flyer' ? d.buttressStone : d.pierStone === 'oak' ? 'limestone' : d.pierStone
  }

  look(d: BayDesign, part: Part, finish: Finish): Look {
    if (finish === 'glass') return this.pane(part)
    const stone = this.stoneOf(d, part), id = surfaceFor(stone, finish), key = `${id}|${stone}|${part}`
    const hit = this.cache.get(key)
    if (hit) return hit
    const s = surface(id), tone = new THREE.Color(finish === 'lead' ? '#8e979c' : finish === 'paving' ? '#cfc4ad' : MATERIALS[stone].tone)
    const base = { map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, color: tone, roughness: 1, metalness: finish === 'lead' ? 0.35 : 0, side: finish === 'lead' ? THREE.DoubleSide : THREE.FrontSide }
    const m = this.mark(part)
    const build = (collapsing: boolean) => {
      const mat = new THREE.MeshStandardNodeMaterial(base) as N
      const big = mx_noise_float(positionWorld.mul(0.21)).mul(0.5).add(mx_noise_float(positionWorld.mul(vec3(1.3, 0.35, 1.3))).mul(0.35))
      // Damp and soot settle low on the walls and in long streaks.
      const age = big.mul(0.16).add(1).mul(mix(0.86, 1, smoothstep(0, 1.6, positionWorld.y)))
      mat.colorNode = mix(materialColor.mul(texture(s.map)).rgb.mul(vec3(age, age.mul(0.995), age.mul(0.98))), m.color, m.amount.mul(0.55))
      if (collapsing) mat.positionNode = falling()
      return mat as THREE.Material
    }
    const look = { live: build(false), collapse: build(true), still: new THREE.MeshStandardMaterial(base) }
    this.cache.set(key, look)
    return look
  }

  paneMap(part: Part): THREE.Texture { return (part === 'aisle' ? this.glass.lowTex : part === 'wall' ? this.glass.endTex : this.glass.highTex).value }

  private pane(part: Part): Look {
    const key = `glass|${part}`, hit = this.cache.get(key)
    if (hit) return hit
    const tex = part === 'aisle' ? this.glass.lowTex : part === 'wall' ? this.glass.endTex : this.glass.highTex
    const build = (collapsing: boolean) => {
      const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N
      mat.colorNode = Fn(() => {
        const t = tex.sample((TSL as N).uv()).rgb, toEye = cameraPosition.sub(positionWorld).normalize()
        // Seen from within, the window is as bright as the sky behind it, and brighter towards the sun.
        const face = max(dot(this.glass.sun, toEye.negate()), 0), glow = this.glass.sky.mul(face.pow(3).mul(1.6).add(1.15))
        // Pale glass, scratches and grime scatter plain daylight too, which keeps the bounced light from turning to one hue.
        const scattered = mix(t, vec3(dot(t, vec3(0.3, 0.5, 0.2))).mul(vec3(1.1, 1.02, 0.92)), 0.68).mul(this.glass.sky).mul(4)
        const inside = mix(t.mul(glow).mul(vec3(1.02, 1, 1.04)), scattered, this.glass.gathering), outside = t.mul(0.05).add(vec3(0.035, 0.045, 0.06).mul(this.glass.sky))
        return mix(outside, inside, frontFacing.select(float(1), float(0)))
      })()
      if (collapsing) mat.positionNode = falling()
      return mat as THREE.Material
    }
    const look = { live: build(false), collapse: build(true), still: new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, side: THREE.DoubleSide }) }
    this.cache.set(key, look)
    return look
  }

  /** Flat colour plus a normal, from which the drawing pass finds its lines. Cut faces are marked so they can be inked solid. */
  draw(part: Part, finish: Finish) {
    const key = finish === 'glass' ? 'glass' : part
    let mat = this.draws.get(key)
    if (mat) return mat
    const m = this.mark(part)
    mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    const n = mat as N
    n.maskNode = dot(positionWorld, this.cut.xyz).greaterThan(this.cut.w).and(dot(positionWorld, this.slab.xyz).lessThan(this.slab.w))
    const cutFace = frontFacing.select(float(0), float(finish === 'glass' ? 0 : 1))
    n.colorNode = mix(vec3(finish === 'glass' ? 0.5 : 1), m.color, m.amount)
    n.mrtNode = (TSL as N).mrt({ output: (TSL as N).output, normal: vec4(normalView.mul(0.5).add(0.5), cutFace) })
    this.draws.set(key, mat)
    return mat
  }
}
