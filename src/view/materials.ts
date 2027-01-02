import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import type { Finish, Part } from '../build/pieces'
import type { Shape } from '../build/pack'
import type { BayDesign } from '../model/params'
import { FIRST_PLACE, LAYERS, PARTS, surfaceOf, TONES, toneOf } from '../build/stone'
import { APART, liftOf, meanOf, ROWS, rowsOf, SLANT } from '../masonry/grain'
import { LIME_TONE } from '../masonry/grained'
import type { MasonryDesign } from '../masonry/design'
import { middle } from '../dome/dome'
import { secondMask, STRIPE } from '../masonry/laid'
import { laidAt } from '../masonry/laidAt'
import { PLACE_IDS, type Quarry, type StonePlace } from '../masonry/quarries'
import { MATERIALS } from '../structure/materials'
import { towerLevels, ways } from '../heights/plan'
import { GH, GW } from './glass'
import { Stain } from './stain'
import { electric } from '../lighting/light'
import { TILE } from './surfaces'
import { colourStack, flatSurface, noiseVolume, normalStack } from './textures'

// The shading language's typings fight long expressions, so nodes are left untyped in this file.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, attribute, cameraPosition, cos, cross, dot, float, frontFacing, fwidth, length, max, min, mix, normalMap, normalView, normalWorld, normalWorldGeometry, pmremTexture, positionGeometry, positionWorld, round, sin, smoothstep, texture, texture3D, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<string, N>

/** The windows and the sky, as everything indoors sees them. */
export class GlassLight {
  sun: N = uniform(new THREE.Vector3(0.5, 0.5, 0.5))
  sunColor: N = uniform(new THREE.Color(1, 1, 1))
  sky: N = uniform(1)
  /** 1 while bounced light is being gathered. */
  gathering: N = uniform(0)
  /** Every picture in every window, one layer each. */
  stack = (() => { const t = new THREE.DataArrayTexture(new Uint8Array([70, 80, 120, 255]), 1, 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t })()
  /** The colour of the pane being drawn. Its layer is written in the glass itself, and turned by the place it stands in. */
  pane: N = (() => {
    const code = round(varying(attribute('kind', 'float'))).toInt(), base = code.shiftRight(14), rest = code.bitAnd(16383), count = max(rest.shiftRight(7), 1), pick = round(varying(attribute('pick', 'float'))).toInt()
    return texture(this.stack, uv()).depth(base.add(rest.bitAnd(127).add(pick).mod(count)))
  })()
  stain = new Stain(4096, this.pane.rgb)
  tint = this.stain.tint
  /** Makes room for n pictures. */
  room(n: number) {
    if (this.stack.image.depth === n && this.stack.image.width === GW) return
    const data = new Uint8Array(GW * GH * 4 * n); for (let i = 0; i < data.length; i += 4) { data[i] = 60; data[i + 1] = 72; data[i + 2] = 110; data[i + 3] = 255 }
    this.stack.dispose(); this.stack.image = { data, width: GW, height: GH, depth: n } as never
    this.stack.wrapS = this.stack.wrapT = THREE.RepeatWrapping; this.stack.magFilter = THREE.LinearFilter; this.stack.minFilter = THREE.LinearMipmapLinearFilter; this.stack.generateMipmaps = true; this.stack.anisotropy = 8; this.stack.needsUpdate = true
  }
  /** One picture by itself, for the path tracer. */
  picture(layer: number) {
    const n = GW * GH * 4, t = new THREE.DataTexture((this.stack.image.data as unknown as Uint8Array).slice(layer * n, (layer + 1) * n), GW, GH)
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
    return t
  }
  paint(layer: number, data: Uint8Array) { (this.stack.image.data as unknown as Uint8Array).set(data, layer * GW * GH * 4); this.stack.addLayerUpdate(layer); this.stack.needsUpdate = true }
}

/** Tells stone that stands indoors from stone under the open sky, so that daylight reaches the inside only through glass. */
export class Indoors {
  /** Half width of the high vessel, half width with aisles, height of the vessel, height of the aisles. */
  private size: N = uniform(new THREE.Vector4(8, 16, 30, 13))
  /** How far each arm runs from the crossing: west, east, south and north. */
  private reach: N = uniform(new THREE.Vector4(20, 20, 0, 0))
  /** Above the triforium the glass itself divides inside from outside, where a walker comes close enough to see: x is its distance from the middle, y the height from which that holds. */
  private glass: N = uniform(new THREE.Vector2(8, 1e6))
  /** Middle of the apse, and the outer edge of the walk round it. z: radius to the chapels' far wall. */
  private apse: N = uniform(new THREE.Vector4(0, 0, 0, 0))
  /** Chapels between the buttresses, as distances from the crossing: those of the nave from x to y, those of the choir from z to w. */
  private beside: N = uniform(new THREE.Vector4(0, 0, 0, 0))
  /** How far those chapels reach from the middle, half the width of the Lady chapel, where it begins, and the middle of its round end. */
  private rooms: N = uniform(new THREE.Vector4(0, 0, 0, 0))
  /** Waved walls of the aisles: size at the foot and the top, bow and height; then length of a bay, its straight ends, where the first begins, and 1 where both ways along are measured; then swells and slide at the foot and the top; then what brings each to size, breadth, and how far they go both ways; then how many bays have them, west, east and in the arms. */
  private wave: N = uniform(new THREE.Vector4(0, 0, 0, 1))
  private swells: N = uniform(new THREE.Vector4(1, 0, 0, 0))
  private crests: N = uniform(new THREE.Vector4(1, 1, 0, 0))
  private form: N = uniform(new THREE.Vector4(1, 1, 0, 0))
  private waved: N = uniform(new THREE.Vector3(0, 0, 0))
  /** A dome over the crossing: sides of its plan, its foot, where it springs, and the middle of its wall. Then the circle that its shell is turned from: its radius, and how far its middle stands off the axis and below the springing. Then its lantern: half width and head. */
  private dome: N = uniform(new THREE.Vector4(0, 1e6, 0, 0))
  private shell: N = uniform(new THREE.Vector3(0, 0, 0))
  private lamp: N = uniform(new THREE.Vector2(0, 0))
  set(s: Shape) {
    const v = s.wave; this.wave.value.set(v?.foot.size ?? 0, v?.top.size ?? 0, v?.bow ?? 0, v?.high ?? 1)
    if (v) {
      const n = s.places.centre?.length ?? 0, alone = s.scope === 'bay'; this.swells.value.set(v.bay, v.rest, alone ? (-v.bay / 2) * n : s.plan.corner, alone ? 1 : 0)
      this.crests.value.set(v.foot.count, v.top.count, v.foot.slide, v.top.slide); this.form.value.set(v.foot.gain, v.top.gain, v.broad, v.both)
      if (alone) this.waved.value.set(n, n, 0); else this.waved.value.set(s.waved.nave, s.waved.choir, s.waved.transept)
    }
    const g = s.dims, l = s.plan, w = g.a + g.tw * 0.35
    this.size.value.set(w, g.outer + 0.2, g.H + 0.5, g.arcadeTop + 0.35)
    this.glass.value.set(g.a + 0.02, s.upper && s.upper.high !== false ? g.triTop : 1e6)
    if (s.scope !== 'bay') { this.reach.value.set(l.west + 0.9, l.east, l.south + 0.9, l.south + 0.9); this.apse.value.set(-l.east, l.ring + 0.2, l.chapels ? l.round - l.east - 0.5 : 0, l.half) }
    else { const h = s.box.max[2] - 0.8; this.reach.value.set(h, h, 0, 0); this.apse.value.set(-1e4, 0, 0, 1) }
    const D = s.scope !== 'bay' ? l.dome : null, M = D && middle(D); this.dome.value.set(D?.sides ?? 0, D ? D.ring - 1 : 1e6, D?.spring ?? 0, M?.wall ?? 0); this.shell.value.set(M?.bow ?? 0, M?.out ?? 0, M?.down ?? 0); this.lamp.value.set(M?.lamp ?? 0, M?.tip ?? 0)
    const b = s.scope !== 'bay' ? l.beside : null, at = (i: number) => l.corner + i * g.L, long = s.scope !== 'bay' && l.lady.n > 0
    this.beside.value.set(...(b ? [at(b.nave[0]), at(b.nave[1]), at(b.choir[0]), at(b.choir[1])] as const : [0, 0, 0, 0] as const)); this.rooms.value.set(b ? b.x1 + 0.35 : 0, long ? l.chapelR + 0.35 : 0, l.east + l.ring, l.far - l.chapelR - 0.9)
  }
  /** How far the wall of an aisle has moved, `t` metres along its arm. view/ground.ts says the same. */
  private edge = (t: N, y: N, bays: N): N => {
    const w = this.wave, q = this.swells, c = this.crests, f = this.form, u = t.sub(q.z).div(q.x), k = u.fract().mul(q.x).sub(q.y).div(q.x.sub(q.y.mul(2))).clamp(0, 1), h = y.div(w.w).clamp(0, 1)
    // The same curve as in wave/wave.ts.
    const form = (v: N): N => { const wide = (x: N): N => x.add(x.mul(float(1).sub(x.mul(x))).mul(f.z.max(0)).mul(0.5)); return f.z.greaterThan(0).select(wide(wide(v)), v.mul(v.abs().max(1e-6).pow(f.z.min(0).mul(-2)))) }
    const curve = (n: N, slide: N): N => { const r = k.sub(slide.mul(k.mul(Math.PI).sin().pow2()).div(Math.PI)), a = r.mul(n).mul(Math.PI * 2), end = float(1).div(n.mul(4)); return mix(form(float(1).sub(a.cos()).mul(0.5)), form(a.sin().mul(smoothstep(float(0), end, r)).mul(smoothstep(float(0), end, float(1).sub(r)))), f.w) }
    const a = curve(c.x, c.z).mul(f.x), b = curve(c.y, c.w).mul(f.y), g = float(1).sub(h)
    return u.greaterThan(0).and(u.lessThan(bays)).select(w.x.mul(a).mul(g).add(w.y.mul(b).mul(h)).add(h.mul(g).mul(4).mul(w.z).mul(mix(a, b, h))), float(0))
  }
  at = (p: N): N => Fn(() => {
    const s = this.size, r = this.reach, w = p.y.greaterThan(this.glass.y).select(this.glass.x, s.x).toConst(), x = p.x.abs(), z = p.z.abs(), along = p.z.lessThan(r.x).and(p.z.greaterThan(r.y.negate())), across = x.lessThan(r.z)
    const high = p.y.lessThan(s.z).and(x.lessThan(w).and(along).or(z.lessThan(w).and(across))), n = this.waved, low = p.y.lessThan(s.w).and(x.lessThan(s.y.add(this.edge(mix(z, p.z, this.swells.w), p.y, p.z.greaterThan(0).select(n.x, n.y)))).and(along).or(z.lessThan(s.y.add(this.edge(x, p.y, n.z))).and(across)))
    const q = vec2(p.x, p.z.sub(this.apse.x)).toConst(), d = q.length(), behind = q.y.lessThan(0.5)
    const round = behind.and(d.lessThan(w).and(p.y.lessThan(s.z)).or(d.lessThan(this.apse.y).and(p.y.lessThan(s.w))))
    // Chapels open one to each side of the apse.
    const a = q.y.negate().atan(q.x), step = this.apse.w.mul(2), off = a.div(step).fract().sub(0.5).mul(step), mid = this.apse.y.add(this.apse.z).mul(0.5), wide = d.mul(sin(off)), deep = d.mul(cos(off))
    const chapel = behind.and(p.y.lessThan(s.w)).and(deep.lessThan(this.apse.z)).and(deep.greaterThan(this.apse.y.sub(1))).and(vec2(wide, deep.sub(mid).max(0)).length().lessThan(this.apse.z.sub(mid).add(0.35)))
    const b = this.beside, q2 = this.rooms, east = p.z.negate(), side = x.lessThan(q2.x).and(p.y.lessThan(s.w)).and(p.z.greaterThan(b.x).and(p.z.lessThan(b.y)).or(east.greaterThan(b.z).and(east.lessThan(b.w))))
    const lady = vec2(x, east.sub(q2.w).max(0)).length().lessThan(q2.y).and(p.y.lessThan(s.w)).and(east.greaterThan(q2.z))
    const D = this.dome, S = this.shell, turn = p.z.atan(p.x), face = float(Math.PI * 2).div(D.x.max(1)), off2 = turn.sub(turn.div(face).round().mul(face)), r2 = length(p.xz).mul(D.x.greaterThan(0.5).select(cos(off2), float(1))).toConst(), far = r2.add(S.y)
    const dome = p.y.greaterThan(D.y).and(r2.lessThan(this.lamp.x).and(p.y.lessThan(this.lamp.y)).or(p.y.lessThan(D.z).select(r2.lessThan(D.w), far.lessThan(S.x).and(p.y.lessThan(D.z.add(S.x.mul(S.x).sub(far.mul(far)).max(0).sqrt()).sub(S.z))))))
    return dome.or(high).or(low).or(round).or(chapel).or(side).or(lady).select(float(1), float(0))
  })()
}

/** How much daylight reaches what stands under a roof but outside the church's own rooms: over the vaults, in the towers and behind the triforium. */
export class Gloom {
  private on: N = uniform(0)
  /** The great roof: half width at the eaves, heights of the eaves and the ridge, height of the vaults' crown. */
  private roof: N = uniform(new THREE.Vector4(8, 30, 40, 29))
  /** The roof over the aisles: from the outer wall up to the high wall, and its heights there. */
  private lean: N = uniform(new THREE.Vector4(16, 9, 14, 17))
  /** How far the roofs run: west, east, south and north. */
  private reach: N = uniform(new THREE.Vector4(20, 20, 20, 0))
  /** Middle of a tower, across and along, and half its width. */
  private tower: N = uniform(new THREE.Vector4(12, 70, 4, 0))
  /** Its lowest floor, the floor of the bells and the platform. */
  private floors: N = uniform(new THREE.Vector4(16, 34, 60, 0))
  set(s: Shape, d: BayDesign) {
    const high = s.upper && s.upper.high !== false; this.on.value = high ? 1 : 0; if (!high) return
    const l = s.plan, g = l.g, w = ways(d, l), v = towerLevels(d, l), aTop = g.arcadeTop + 0.6
    this.roof.value.set(w.roof.e, w.roof.eaves, w.roof.top, g.H + 0.3); this.lean.value.set(g.outer, w.xo, aTop, Math.min(g.triTop - 0.2, aTop + g.A * 0.55))
    this.reach.value.set(l.west + l.front - 0.3, l.east, l.south + l.front - 0.3, 0); this.tower.value.set(v.zc, l.west + v.xc, v.h - 0.2, v.slim - 0.2); this.floors.value.set(g.triTop, v.clear, v.top, 0)
  }
  /** 1 under the open sky. */
  at = (p: N): N => Fn(() => {
    const r = this.roof, x = p.x.abs(), z = p.z.abs(), along = p.z.lessThan(this.reach.x).and(p.z.greaterThan(this.reach.y.negate())), across = x.lessThan(this.reach.z)
    const wide = min(r.x.mul(r.z.sub(p.y)).div(r.z.sub(r.y)), r.x).toConst(), apse = p.z.lessThan(this.reach.y.negate().add(0.1)).and(vec2(p.x, p.z.add(this.reach.y)).length().lessThan(wide))
    const attic = p.y.greaterThan(r.w).and(x.lessThan(wide).and(along).or(z.lessThan(wide).and(across)).or(apse))
    const q = this.lean, under = (t: N) => p.y.lessThan(mix(q.w, q.z, t.sub(q.y).div(q.x.sub(q.y)).clamp(0, 1))), aisle = x.lessThan(q.x).and(along).and(under(x)).or(z.lessThan(q.x).and(across).and(under(z)))
    const t = this.tower, f = this.floors, ax = x.sub(t.x).abs(), az = p.z.sub(t.y).abs(), room = max(ax, az), low = p.y.greaterThan(f.x).and(p.y.lessThan(f.y)).and(room.lessThan(t.z)), bells = p.y.greaterThan(f.y.sub(0.1)).and(p.y.lessThan(f.z.sub(0.05))).and(room.lessThan(t.w))
    return this.on.lessThan(0.5).select(float(1), bells.select(float(0.3), attic.or(aisle).or(low).select(float(0.08), float(1))))
  })()
}

function levelGround() { const t = new THREE.DataTexture(new Uint16Array(1), 1, 1, THREE.RedFormat, THREE.HalfFloatType); t.needsUpdate = true; return t }
/** Shared by every material while the building falls. */
export const fall = { time: uniform(0) as N, on: uniform(0) as N, /** Height of the ground that the stones come to rest on, over a square of 400 m. */ ground: texture(levelGround()) as N, /** Floor of the crypt, for what falls into it. */ low: uniform(0) as N }

/** Moves each stone as a body: it waits, drops, tumbles and comes to rest in the heap. */
const falling = Fn(() => {
  const c = attribute('chunk', 'vec4'), r = attribute('chunkSeed', 'vec4'), tag = attribute('chunkKind', 'float'), deep = tag.greaterThan(3.5), kind = deep.select(tag.sub(4), tag)
  const t = max(fall.time.sub(c.w).sub(attribute('wait', 'float')), 0), rest = deep.select(r.w.mul(1.1).add(fall.low), r.w.mul(2.2)).add(0.15)
  const spot = attribute('place', 'vec4'), lies = fall.ground.sample(vec2(c.x.mul(spot.z).add(c.z.mul(spot.w)).add(spot.x), c.z.mul(spot.z).sub(c.x.mul(spot.w)).add(spot.y)).div(400).add(0.5)).level(0).r.mul(deep.select(float(0), float(1)))
  const fell = max(c.y.sub(rest).sub(lies), 0).toConst(), drop = min(t.mul(t).mul(4.9), fell), land = fell.div(4.9).sqrt()
  const air = min(t, land), spin = air.mul(r.z.mul(2.2).add(0.4))
  const axis = vec3(r.x.sub(0.5), 0.15, r.y.sub(0.5)).normalize(), loose = smoothstep(0, 0.22, t)
  const size = kind.lessThan(0.5).select(float(1), kind.lessThan(1.5).select(loose.oneMinus(), loose)), q = positionGeometry.sub(c.xyz).mul(size)
  const turned = q.mul(cos(spin)).add(cross(axis, q).mul(sin(spin))).add(axis.mul(dot(axis, q)).mul(cos(spin).oneMinus()))
  const drift = vec3(r.x.sub(0.5).mul(2.4), 0, r.y.sub(0.5).mul(2.4)).mul(air)
  const p = c.xyz.add(turned).add(drift).sub(vec3(0, drop, 0)), place = attribute('place', 'vec4')
  // Every copy of the bay falls by itself, so its place in the nave is applied last.
  return vec3(p.x.mul(place.z).add(p.z.mul(place.w)).add(place.x), p.y, p.z.mul(place.z).sub(p.x.mul(place.w)).add(place.y))
})

export const STATUS_COLOR = { stands: '#6fb58a', risk: '#e0a63c', fails: '#e2523f' } as const

const OWN: Partial<Record<(typeof TONES)[number], string>> = { lead: '#8e979c', paving: '#cfc4ad', gold: '#e8b64a', linen: '#f4efe2', rush: '#c2a467', marble: '#e6dfd0', dark: '#57504a', wax: '#f3e6c4', iron: '#3a3836', flame: '#ffb45a', bronze: '#8a6236', tin: '#d3d6d8', azure: '#2f4f86', red: '#8e2026', green: '#2f5d3a', violet: '#4d2f6b' }
const placeOfTone = (t: string) => (t.startsWith('place ') ? (t.slice(6) as StonePlace) : undefined)
/** The places take their colour from the stones chosen for them: see setStones. */
const toneColour = (t: (typeof TONES)[number]) => new THREE.Color(placeOfTone(t) || t === 'inlay' ? MATERIALS.limestone.tone : (OWN[t] ?? MATERIALS[(t === 'milan' ? 'marble' : t) as keyof typeof MATERIALS].tone))
/** Average squared albedo of each surface, for light that has already lost its detail. */
const MEAN: Record<(typeof LAYERS)[number], number> = { ashlar: 0.36, dressed: 0.38, web: 0.35, paving: 0.27, lead: 0.1, brick: 0.26, oak: 0.2, voussoir: 0.38, whole: 0.38 }

/** Rows kept for each place: three of its own, and the grain of two stones. */
const BED = 3 + ROWS * 2

const kindOfVertex = () => {
  const k = round(varying(attribute('kind', 'float'))).toInt().toConst()
  return { part: k.bitAnd(31), layer: k.shiftRight(5).bitAnd(15), tone: k.shiftRight(9) }
}

const blankSky = () => { const t = new THREE.DataTexture(new Uint8Array([90, 110, 140, 255]), 1, 1); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; return t }

export class Materials {
  glass = new GlassLight()
  indoors = new Indoors()
  gloom = new Gloom()
  /** The light a walker carries where there is no other: 0 is out. */
  lantern: N = uniform(0)
  /** The sky's light, for everything out of doors. */
  heaven: N = pmremTexture(blankSky())
  /** xyz: colour laid over a part, w: how strongly. */
  private marks = PARTS.map(() => new THREE.Vector4(1, 1, 1, 0))
  private marksNode: N = uniformArray(this.marks, 'vec4')
  private tones: N = uniformArray(TONES.map(toneColour), 'color')
  private tiles: N = uniformArray(LAYERS.map(l => 1 / TILE[l]), 'float')
  private means: N = uniformArray(LAYERS.map(l => MEAN[l]), 'float')
  private noise = noiseVolume()
  /** For every place: how its two stones are laid, what each comes to from afar, and the grain of the first and the second. */
  private beds = Array.from({ length: PLACE_IDS.length * BED }, () => new THREE.Vector4())
  private bedsNode: N = uniformArray(this.beds, 'vec4')
  /** One strip for every place, white where a course is of the second stone. */
  private stripes = (() => { const t = new THREE.DataArrayTexture(new Uint8Array(STRIPE * PLACE_IDS.length), 1, STRIPE, PLACE_IDS.length); t.format = THREE.RedFormat; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t })()
  private work: MasonryDesign | null = null
  /** Which stone stands where. Nothing is cut anew for it. */
  setStones(m: MasonryDesign | null) {
    this.work = m; this.stills.clear()
    PLACE_IDS.forEach((p, i) => {
      const l = m && laidAt(m, p); if (!l) return
      const at = i * BED, put = (k: number, a: number[]) => { for (let r = 0; r * 4 < a.length; r++) this.beds[at + k + r].set(a[r * 4], a[r * 4 + 1], a[r * 4 + 2], a[r * 4 + 3]) }, lit = ({ q, polished }: { q: Quarry; polished: boolean }) => meanOf(q, polished).map(c => c * liftOf(q, polished)) as [number, number, number], a = lit(l.first), b = l.second ? lit(l.second) : a, mask = secondMask(m, p)
      put(0, [mask.mode, mask.tiles, mask.share, mask.layer]); put(1, [...a, l.first.polished ? 1 : 0]); put(2, [...b, l.second?.polished ? 1 : 0])
      put(3, rowsOf(l.first.q, l.first.polished)); put(3 + ROWS, rowsOf((l.second ?? l.first).q, (l.second ?? l.first).polished))
      ;(this.stripes.image.data as Uint8Array).set(mask.strip, i * STRIPE)
      ;(this.tones.array as THREE.Color[])[FIRST_PLACE + i].setRGB(...(a.map((c, k) => c + (b[k] - c) * mask.share) as [number, number, number]), THREE.LinearSRGBColorSpace)
      if (p === 'floor') (this.tones.array as THREE.Color[])[TONES.indexOf('inlay')].setRGB(...b, THREE.LinearSRGBColorSpace)
    })
    this.stripes.needsUpdate = true
  }
  /** What is laid at a point: how much of the second stone, from 0 to 1. Evened out where the courses are too far off to be told apart. */
  private second = (place: N, layer: N, part: N, mark: N): N => {
    const how = this.bedsNode.element(place.mul(BED)).toConst(), at = uv(), cell = at.mul(6 / TILE.paving).mul(Math.PI), soft = fwidth(cell).length().add(0.004)
    const strip = texture(this.stripes, vec2(0.5, at.y.mul(this.tiles.element(layer)).div(how.y))).depth(place).r, chequer = smoothstep(soft.negate(), soft, sin(cell.x).mul(sin(cell.y))), any = smoothstep(how.z.sub(0.01), how.z.add(0.01), mark.sub(0.2).div(0.8)).oneMinus()
    // A string course lies along the wall, so its long stones are all of one kind.
    return layer.equal(round(how.w).toInt()).and(part.notEqual(PARTS.indexOf('wall')).or(layer.notEqual(LAYERS.indexOf('voussoir')))).select(how.x.lessThan(0.5).select(float(0), how.x.lessThan(1.5).select(strip, how.x.lessThan(2.5).select(any, chequer))), float(0))
  }
  /** A stone of the library at a point of its block: the same sum as grainOf in masonry/grain.ts, save that what is too far off to be told apart is evened out. */
  private rock = (tone: N, place: N, other: N, where: N, mark: N): N => Fn(() => {
    const out = vec3(1).toVar()
    If(tone.greaterThanEqual(FIRST_PLACE), () => {
      const is = other.greaterThan(0.5).toConst(), from = place.mul(BED).toConst(), base = from.add(is.select(3 + ROWS, 3)).toConst(), row = (i: number) => this.bedsNode.element(base.add(i)).toConst(), n = (p: N) => texture3D(this.noise, vec3(...SLANT.map(r => dot(p, vec3(...r)))).div(8), 0).r.mul(2).sub(1)
      const C = row(0), V = row(1), S = row(2), a = row(3), b = row(4), c = row(5), x = where.add(vec3(...APART).mul(mark)).toConst(), far = cameraPosition.sub(positionWorld).length().mul(0.001).toConst(), near = (size: N) => smoothstep(0.25, 0.7, far.mul(size)).oneMinus()
      const warp = n(x.mul(0.9)).toConst(), cloud = mix(0.5, smoothstep(-0.3, 0.3, n(x.mul(vec3(a.x, a.x.mul(a.y), a.x)).add(warp.mul(0.6)))), near(a.x))
      const vein = smoothstep(0, a.w, n(x.mul(a.z).add(warp.mul(1.9))).abs()).oneMinus().mul(smoothstep(-0.25, 0.35, n(x.zxy.mul(a.z).mul(0.37).add(5)))).mul(near(a.z.div(a.w).mul(0.12)))
      const speck = mix(c.x, smoothstep(b.y, b.y.add(0.16), n(x.zxy.mul(b.x)).add(n(x.mul(b.x).mul(1.73)).mul(0.6))), near(b.x)), pore = smoothstep(0.34, 0.5, n(x.mul(vec3(26, 78, 26)))).mul(near(50)).mul(b.z)
      const own = mix(mix(mix(c.yzw, C.xyz, cloud.mul(C.w)), V.xyz, vein.mul(V.w)), S.xyz, speck.mul(S.w)).mul(pore.mul(0.6).oneMinus()).mul(b.w)
      // Where one pixel holds something of both stones, the rest of it is the other one.
      const rest = this.bedsNode.element(from.add(is.select(1, 2))).xyz, seen = mix(own, rest, min(other, other.oneMinus()))
      // The mortar between the stones keeps its own colour.
      out.assign(mix(vec3(LIME_TONE), seen, mark.div(0.2).min(1)))
    }).Else(() => { out.assign(this.tones.element(tone)) })
    return out
  })()
  /** The drawing keeps only what lies beyond this plane: dot(n, p) > w. */
  cut: N = uniform(new THREE.Vector4(0, 0, 1, -1e6))
  slab: N = uniform(new THREE.Vector4(0, 0, 1, 1e6))

  mark(part: Part, colour: string, amount: number) { const c = new THREE.Color(colour); this.marks[PARTS.indexOf(part)].set(c.r, c.g, c.b, amount) }
  private marked = (base: N, part: N, strength: number) => { const m = this.marksNode.element(part); return mix(base, m.xyz, m.w.mul(strength).min(1)) }

  /** The sky's light on whatever stands out of doors. */
  daylight: N = this.heaven.mul(this.indoors.at(positionWorld.add(normalWorldGeometry.mul(0.12))).oneMinus()).mul(0.8)

  private build(collapsing: boolean) {
    const mat = new THREE.MeshStandardNodeMaterial() as N
    const { part, layer, tone } = kindOfVertex()
    // A roof always has the sky above it, even where a hall's own curve is only guessed at.
    mat.envNode = part.equal(PARTS.indexOf('roof')).select(this.heaven.mul(0.8), this.daylight.mul(this.gloom.at(positionWorld.add(normalWorldGeometry.mul(0.12)))).mul(part.equal(PARTS.indexOf('stair')).select(float(0.05), float(1))))
    const at = uv().mul(this.tiles.element(layer)), texel = texture(colourStack, at).depth(layer).toVar(), slope = texture(normalStack, at).depth(layer).toVar()
    // A falling stone keeps the grain it had in the wall.
    const spot = collapsing ? attribute('place', 'vec4') : null, where = spot ? varying(vec3(positionGeometry.x.mul(spot.z).add(positionGeometry.z.mul(spot.w)).add(spot.x), positionGeometry.y, positionGeometry.z.mul(spot.z).sub(positionGeometry.x.mul(spot.w)).add(spot.y))) : positionWorld
    const INLAY = TONES.indexOf('inlay'), place = tone.equal(INLAY).select(PLACE_IDS.indexOf('floor'), max(tone.sub(FIRST_PLACE), 0)).toConst(), other = tone.equal(INLAY).select(float(1), this.second(place, layer, part, slope.a)).toVar()
    const n = (scale: N) => texture3D(this.noise, positionWorld.mul(scale).div(8), 0).r.mul(2).sub(1)
    // Damp and soot settle low on the walls and in long streaks.
    const age = n(vec3(0.21)).mul(0.5).add(n(vec3(1.3, 0.35, 1.3)).mul(0.35)).mul(0.16).add(1).mul(mix(0.86, 1, smoothstep(0, 1.6, positionWorld.y)))
    // Tin, bronze, paint, linen and wax have no joints, so they leave out the picture of the stone.
    const tin = tone.equal(TONES.indexOf('tin')), plain = tin.or(tone.equal(TONES.indexOf('azure'))).or(tone.equal(TONES.indexOf('red'))).or(tone.equal(TONES.indexOf('green'))).or(tone.equal(TONES.indexOf('violet'))).or(tone.equal(TONES.indexOf('bronze'))).or(tone.equal(TONES.indexOf('linen'))).or(tone.equal(TONES.indexOf('wax')))
    // Gilding has none either, nor the polished slabs of an altar; only a floor is laid in squares.
    const leaf = tone.equal(TONES.indexOf('gold')), slab = tone.equal(TONES.indexOf('marble')).or(tone.equal(TONES.indexOf('dark'))).and(part.notEqual(PARTS.indexOf('floor'))), smooth = plain.or(leaf).or(slab)
    const colour = this.marked(smooth.select(slab.select(vec3(0.34), leaf.select(vec3(0.4), vec3(0.5))), texel.rgb.mul(texel.rgb)).mul(this.rock(tone, place, other, where, slope.a)).mul(vec3(age, age.mul(0.995), age.mul(0.98))), part, 0.55).toVar()
    mat.colorNode = colour
    // A lantern in the hand, a little below the eye.
    const beam = cameraPosition.sub(vec3(0, 0.35, 0)).sub(positionWorld), far = beam.length()
    mat.emissiveNode = colour.mul(vec3(1, 0.72, 0.44)).mul(max(dot(normalWorld, beam.div(far)), 0).mul(0.85).add(0.15)).mul(this.lantern.mul(1.2)).div(far.mul(far).mul(0.16).add(1.6))
    if (electric) { electric.indoors = this.indoors.at; mat.emissiveNode = mat.emissiveNode.add(electric.glow(colour, positionWorld, normalWorld)) }
    const gilt = tone.equal(TONES.indexOf('gold')).or(tone.equal(TONES.indexOf('bronze'))), polished = tone.equal(TONES.indexOf('marble')).or(tone.equal(TONES.indexOf('dark'))), shiny = tone.greaterThanEqual(FIRST_PLACE).and(this.bedsNode.element(place.mul(BED).add(other.greaterThan(0.5).select(2, 1))).w.greaterThan(0.5))
    mat.roughnessNode = gilt.or(tin).select(float(0.32), slab.select(float(0.26), polished.select(texel.a.mul(0.5), texel.a.mul(shiny.select(float(0.36), float(1))))))
    mat.metalnessNode = layer.equal(LAYERS.indexOf('lead')).select(float(0.35), gilt.select(float(0.85), tin.select(float(0.5), float(0))))
    mat.normalNode = normalMap(smooth.select(vec3(0.5, 0.5, 1), slope.rgb))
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

  /** The stone has been painted anew, perhaps with pictures of another size. */
  recut(across: Record<(typeof LAYERS)[number], number>) { LAYERS.forEach((l, i) => { this.tiles.array[i] = 1 / across[l] }); this.stills.clear() }
  private stills = new Map<string, THREE.MeshStandardMaterial>()
  async still(d: BayDesign, part: Part, finish: Finish) {
    if (finish === 'glass') return new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, side: THREE.DoubleSide })
    const id = surfaceOf(d, part, finish), tone = toneOf(d, part, finish), key = id + tone + (part === 'floor'), place = placeOfTone(tone), laid = this.work && (place || tone === 'inlay') ? laidAt(this.work, place ?? 'floor') : undefined, rock = laid && !place ? { first: laid.second ?? laid.first } : laid, hit = this.stills.get(key)
    if (hit) return hit
    const m = new THREE.MeshStandardMaterial({ ...(finish === 'tin' || finish === 'azure' || finish === 'red' || finish === 'green' || finish === 'violet' || finish === 'linen' || finish === 'wax' || finish === 'gold' || (part !== 'floor' && (finish === 'marble' || finish === 'dark')) ? {} : await flatSurface(id, rock && { key: `${place} ${JSON.stringify(rock)}`, ...rock, mask: place && rock.second && secondMask(this.work!, place) })), color: rock ? 0xffffff : toneColour(tone), roughness: finish === 'tin' ? 0.45 : finish === 'gold' ? 0.35 : part !== 'floor' && (finish === 'marble' || finish === 'dark') ? 0.26 : 1, metalness: finish === 'lead' ? 0.35 : finish === 'tin' ? 0.6 : 0, side: finish === 'lead' ? THREE.DoubleSide : THREE.FrontSide })
    this.stills.set(key, m)
    return m
  }

  private made = new Map<boolean, THREE.Material>()
  pane(collapsing = false): THREE.Material {
    const hit = this.made.get(collapsing)
    if (hit) return hit
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) as N
    mat.colorNode = Fn(() => {
      const t = this.glass.pane.rgb, toEye = cameraPosition.sub(positionWorld).normalize()
      // Seen from within, the window is as bright as the sky behind it, and brighter towards the sun.
      const face = max(dot(this.glass.sun, toEye.negate()), 0), glow = this.glass.sky.mul(face.pow(3).mul(1.6).add(1.15))
      // Pale glass, scratches and grime scatter plain daylight too, which keeps the bounced light from turning to one hue.
      const scattered = mix(t, vec3(dot(t, vec3(0.3, 0.5, 0.2))).mul(vec3(1.1, 1.02, 0.92)), 0.68).mul(this.glass.sky).mul(4)
      const inside = mix(t.mul(glow).mul(vec3(1.02, 1, 1.04)), scattered, this.glass.gathering)
      // The sky lies on it as on still water, most where it is seen aslant.
      const n = normalWorldGeometry.normalize(), lean = dot(n, toEye), up = lean.mul(2).mul(n.y).sub(toEye.y), aslant = lean.abs().oneMinus().max(0).pow(4).mul(0.6).add(0.07)
      const sheen = mix(vec3(0.05, 0.06, 0.04), mix(vec3(0.62, 0.7, 0.78), vec3(0.24, 0.4, 0.68), up.max(0)), smoothstep(-0.08, 0.06, up)).mul(aslant).mul(this.glass.sky)
      // From outside it is dark by day, and glows with the candles by night.
      const outside = t.mul(this.glass.sky.mul(0.05).add(smoothstep(0.3, 0.12, this.glass.sky).mul(0.5))).add(vec3(0.035, 0.045, 0.06).mul(this.glass.sky)).add(sheen).add(electric ? t.mul(electric.within) : vec3(0))
      return frontFacing.select(inside, outside)
    })()
    if (collapsing) mat.positionNode = falling()
    this.made.set(collapsing, mat)
    return mat
  }

  /** Candle flames, each trembling in its own time. */
  flame = (() => {
    const m = new THREE.MeshBasicNodeMaterial() as N, t = (TSL as N).time, o = positionWorld.x.mul(7.3).add(positionWorld.z.mul(11.1))
    const flick = sin(t.mul(9).add(o)).mul(0.12).add(sin(t.mul(23).add(o.mul(1.7))).mul(0.08)).add(1)
    m.colorNode = vec3(3.4, 1.75, 0.55).mul(flick).mul(electric ? electric.relief : float(1))
    m.positionNode = positionGeometry.add(vec3(sin(t.mul(3.1).add(positionGeometry.x.mul(9))).mul(0.004), 0, cos(t.mul(2.7).add(positionGeometry.z.mul(9))).mul(0.004)))
    return m as THREE.Material
  })()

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
