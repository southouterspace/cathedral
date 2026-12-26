import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import type { Finish, Part } from '../build/pieces'
import type { TraceryPlan } from '../build/shapes'
import type { BayDesign, Dims } from '../model/params'
import { LAYERS, PARTS, stoneOf, surfaceFor, TONES, toneOf } from '../build/stone'
import { MATERIALS } from '../structure/materials'
import { TILE } from './surfaces'
import { colourStack, flatSurface, noiseVolume, normalStack } from './textures'

// The shading language's typings fight long expressions, so nodes are left untyped in this file.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, attribute, cameraPosition, cos, cross, dot, float, frontFacing, fract, materialColor, max, min, mix, normalMap, normalView, positionGeometry, positionWorld, round, sin, smoothstep, texture, texture3D, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<string, N>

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
  const size = kind.lessThan(0.5).select(float(1), kind.lessThan(1.5).select(loose.oneMinus(), loose)), q = positionGeometry.sub(c.xyz).mul(size)
  const turned = q.mul(cos(spin)).add(cross(axis, q).mul(sin(spin))).add(axis.mul(dot(axis, q)).mul(cos(spin).oneMinus()))
  const drift = vec3(r.x.sub(0.5).mul(2.4), 0, r.y.sub(0.5).mul(2.4)).mul(air)
  const p = c.xyz.add(turned).add(drift).sub(vec3(0, drop, 0)), place = attribute('place', 'vec3')
  // Every copy of the bay falls by itself, so its place in the nave is applied last.
  return vec3(p.x.mul(place.y).add(p.z.mul(place.z)), p.y, p.z.mul(place.y).sub(p.x.mul(place.z)).add(place.x))
})

export const STATUS_COLOR = { stands: '#6fb58a', risk: '#e0a63c', fails: '#e2523f' } as const

const toneColour = (t: (typeof TONES)[number]) => new THREE.Color(t === 'lead' ? '#8e979c' : t === 'paving' ? '#cfc4ad' : MATERIALS[t].tone)
/** Average squared albedo of each surface, for light that has already lost its detail. */
const MEAN: Record<(typeof LAYERS)[number], number> = { ashlar: 0.36, dressed: 0.38, web: 0.35, paving: 0.27, lead: 0.1, brick: 0.26, oak: 0.2 }

const kindOfVertex = () => {
  const k = round(varying(attribute('kind', 'float'))).toInt().toConst()
  return { part: k.bitAnd(31), layer: k.shiftRight(5).bitAnd(15), tone: k.shiftRight(9) }
}

export class Materials {
  glass = new GlassLight()
  /** xyz: colour laid over a part, w: how strongly. */
  private marks = PARTS.map(() => new THREE.Vector4(1, 1, 1, 0))
  private marksNode: N = uniformArray(this.marks, 'vec4')
  private tones: N = uniformArray(TONES.map(toneColour), 'color')
  private tiles: N = uniformArray(LAYERS.map(l => 1 / TILE[l]), 'float')
  private means: N = uniformArray(LAYERS.map(l => MEAN[l]), 'float')
  private noise = noiseVolume()
  private panes = new Map<string, THREE.Material>()
  /** The drawing keeps only what lies beyond this plane: dot(n, p) > w. */
  cut: N = uniform(new THREE.Vector4(0, 0, 1, -1e6))
  slab: N = uniform(new THREE.Vector4(0, 0, 1, 1e6))

  mark(part: Part, colour: string, amount: number) { const c = new THREE.Color(colour); this.marks[PARTS.indexOf(part)].set(c.r, c.g, c.b, amount) }
  private marked = (base: N, part: N, strength: number) => { const m = this.marksNode.element(part); return mix(base, m.xyz, m.w.mul(strength).min(1)) }

  private build(collapsing: boolean) {
    const mat = new THREE.MeshStandardNodeMaterial() as N
    const { part, layer, tone } = kindOfVertex(), at = uv().mul(this.tiles.element(layer)), texel = texture(colourStack, at).depth(layer).toVar()
    const n = (scale: N) => texture3D(this.noise, positionWorld.mul(scale).div(8), 0).r.mul(2).sub(1)
    // Damp and soot settle low on the walls and in long streaks.
    const age = n(vec3(0.21)).mul(0.5).add(n(vec3(1.3, 0.35, 1.3)).mul(0.35)).mul(0.16).add(1).mul(mix(0.86, 1, smoothstep(0, 1.6, positionWorld.y)))
    mat.colorNode = this.marked(texel.rgb.mul(texel.rgb).mul(this.tones.element(tone)).mul(vec3(age, age.mul(0.995), age.mul(0.98))), part, 0.55)
    mat.roughnessNode = texel.a
    mat.metalnessNode = layer.equal(LAYERS.indexOf('lead')).select(float(0.35), float(0))
    mat.normalNode = normalMap(texture(normalStack, at).depth(layer))
    if (collapsing) mat.positionNode = falling()
    return mat as THREE.Material
  }
  /** The one stone that dresses the whole building. */
  stone = this.build(false)
  /** Made only when something first falls. */
  private loose?: THREE.Material
  get rubble() { return (this.loose ??= this.build(true)) }

  /** Fills the depth first, so that no hidden stone is ever lit. */
  depth = (() => {
    const m = new THREE.MeshBasicNodeMaterial()
    m.colorWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1
    return m
  })()

  /** Matt stone for the double that gathers bounced light. */
  plain = (() => {
    const m = new THREE.MeshLambertNodeMaterial() as N, { layer, tone } = kindOfVertex()
    m.colorNode = this.tones.element(tone).mul(this.means.element(layer))
    return m as THREE.Material
  })()

  wire = (() => {
    const m = new THREE.LineBasicNodeMaterial({ transparent: true, opacity: 0.16, depthWrite: false }) as N, { part } = kindOfVertex()
    m.colorNode = this.marked(vec3(0.42, 0.6, 0.85), part, 1.6)
    return m as THREE.Material
  })()

  private stills = new Map<string, THREE.MeshStandardMaterial>()
  async still(d: BayDesign, part: Part, finish: Finish) {
    if (finish === 'glass') return new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, side: THREE.DoubleSide })
    const id = surfaceFor(stoneOf(d, part), finish), tone = toneOf(d, part, finish), key = id + tone, hit = this.stills.get(key)
    if (hit) return hit
    const m = new THREE.MeshStandardMaterial({ ...(await flatSurface(id)), color: toneColour(tone), roughness: 1, metalness: finish === 'lead' ? 0.35 : 0, side: finish === 'lead' ? THREE.DoubleSide : THREE.FrontSide })
    this.stills.set(key, m)
    return m
  }

  paneMap(part: Part): THREE.Texture { return (part === 'aisle' ? this.glass.lowTex : part === 'wall' ? this.glass.endTex : this.glass.highTex).value }

  pane(part: Part, collapsing = false): THREE.Material {
    const key = `${part}|${collapsing}`, hit = this.panes.get(key)
    if (hit) return hit
    const tex = part === 'aisle' ? this.glass.lowTex : part === 'wall' ? this.glass.endTex : this.glass.highTex
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N
    mat.colorNode = Fn(() => {
      const t = tex.sample(uv()).rgb, toEye = cameraPosition.sub(positionWorld).normalize()
      // Seen from within, the window is as bright as the sky behind it, and brighter towards the sun.
      const face = max(dot(this.glass.sun, toEye.negate()), 0), glow = this.glass.sky.mul(face.pow(3).mul(1.6).add(1.15))
      // Pale glass, scratches and grime scatter plain daylight too, which keeps the bounced light from turning to one hue.
      const scattered = mix(t, vec3(dot(t, vec3(0.3, 0.5, 0.2))).mul(vec3(1.1, 1.02, 0.92)), 0.68).mul(this.glass.sky).mul(4)
      const inside = mix(t.mul(glow).mul(vec3(1.02, 1, 1.04)), scattered, this.glass.gathering), outside = t.mul(0.05).add(vec3(0.035, 0.045, 0.06).mul(this.glass.sky))
      return mix(outside, inside, frontFacing.select(float(1), float(0)))
    })()
    if (collapsing) mat.positionNode = falling()
    this.panes.set(key, mat)
    return mat
  }

  /** Flat colour plus a normal, from which the drawing pass finds its lines. Cut faces are marked so they can be inked solid. */
  private drawing(glass: boolean) {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), n = mat as N
    n.maskNode = dot(positionWorld, this.cut.xyz).greaterThan(this.cut.w).and(dot(positionWorld, this.slab.xyz).lessThan(this.slab.w))
    n.colorNode = glass ? vec3(0.5) : this.marked(vec3(1), kindOfVertex().part, 1)
    n.mrtNode = (TSL as N).mrt({ output: (TSL as N).output, normal: vec4(normalView.mul(0.5).add(0.5), glass ? float(0) : frontFacing.select(float(0), float(1))) })
    return mat
  }
  drawn = this.drawing(false)
  drawnGlass = this.drawing(true)
}
