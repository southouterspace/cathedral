import { airOf } from '../sound/air'
import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { LightProbeGrid } from './bounced'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import { buildBelfry, piecesAtRest } from '../belfry/build'
import type { BelfryDesign } from '../belfry/design'
import type { OrganDesign } from '../organ/design'
import { buildOrgan, organPieces } from '../organ/build'
import { layoutOrgan } from '../organ/layout'
import { build, type Scope } from '../build/church'
import { belfryTowers } from '../build/front'
import { withStage } from '../structure/church'
import { baseOf } from '../build/names'
import { PANE, partAt, PICK, placeMatrix, toGeometry, type Ground, type Packed, type Shape } from '../build/pack'
import type { Part, Piece } from '../build/pieces'
import { REACH, type Rubble, type Wreck } from '../build/shatter'
import { PARTS } from '../build/stone'
import { SOLID, type BayDesign } from '../model/params'
import { readDrawn, settle, type Drawn, type Kind, type Paper } from '../model/compass'
import type { Own } from '../model/own'
import type { TraceryPlan } from '../build/shapes'
import type { Placement } from '../mosaic/library'
import type { Tiles } from './tiles'
import type { Analysis, PartId } from '../structure/analyse'
import { fall, Materials, STATUS_COLOR } from './materials'
import { Heaven, meadow } from './heaven'
import { pits, sunk } from '../chapels/crypt'
import { HALF, isLevel, pack, type LandDesign } from '../land/design'
import { flag } from '../flags'
import { contours, profile, profileAlong } from '../land/lines'
import { podium } from '../land/podium'
import { Site, steepest, strike } from '../land/site'
import { reachOf, Terrain, Turf } from '../land/terrain'
import { press, ramp, type Hold } from '../land/tools'
import { altarOf } from '../seating/layout'
import { EYE, floorAt, indoors, step } from './ground'
import { arrives, ascend, ascentOf, type Ascent } from '../heights/ascent'
import { tread } from '../heights/tread'
import { reach, type Stretch } from '../heights/walk'
import { broaden, landLines, drawnLines, disposeGroup, geometryLines, planLines, ribLines, thrustLines, traceLines, withinShapes } from './overlay'
import { standing } from '../model/saints'
import { nearLamps, Saints } from './company'
import { labyrinthAt } from '../labyrinth/place'
import { HURRY, PACE, paceAt, STAY, walkOf, type Walk } from '../labyrinth/walk'
import { follow, tale, telling, way, type Reading, type Station } from './procession'
import { picturesFor } from './programme'
import { daylight, MOON, moonlight, nightfall, skyTexture, sunDirection, type SkyTime } from './sun'
import { paintSurfaces, repaint } from './textures'
import { stonesOf, type MasonryDesign } from '../masonry/design'
import { Hand, latest } from '../work/client'
import { Pace } from './pace'
import { across, luxOfUnit } from '../lighting/photometry'
import { Bodies } from '../lighting/bodies'
import { levelOf, type LightingDesign } from '../lighting/design'
import { electric } from '../lighting/light'
import { altarZ } from '../lighting/place'
import { Rig, type Lights } from '../lighting/rig'
import { heightAt, metresAt, acrossBay, angle, met, square, ways as waysOf, type Cut } from '../drawings/design'
import { Ink } from '../drawings/ink'
import type { Solid } from '../drawings/slice'
import { guides, type FigureView, type Guide } from '../model/figure'
import { derive, PIED } from '../model/params'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, Loop, texture, uniform, pass, mrt, output, normalView, screenUV, screenCoordinate, screenSize, interleavedGradientNoise, getViewPosition, vec2, vec3, vec4, float, mix, dot, max, min, smoothstep, renderOutput, rtt } = TSL as unknown as Record<string, N>

/** Choices that change who stands in the niches and nothing else. */
const SAINTLY = new Set<keyof BayDesign>(['saints', 'pictures', 'statueStone', 'statueInside', 'statueAge', 'drawn', ...Object.keys(SOLID) as (keyof BayDesign)[], 'facing', 'rebar'])
const FAINT = 0.26
/** Being led in by the great door, through the story in the windows, up the stairs, or along the labyrinth. */
export type Led = 'way' | 'tale' | 'climb' | 'maze'
export type View = 'walk' | 'model' | 'section' | 'elevation' | 'plan' | 'wire'
/** Which way a drawing looks. `free` turns in space; `nave` stands in the middle and looks at the inside wall. */
export type Face = 'free' | 'front' | 'side' | 'nave'
export const isDrawing = (v: View) => v === 'section' || v === 'elevation' || v === 'plan'

/** One drawing of the church: cut upright, cut level at a height in storeys, or seen whole from outside. */
export type Cutting = { id: string; view: 'section'; cut: Cut } | { id: string; view: 'plan'; y: number } | { id: string; view: 'elevation'; turn: number }
/** Where the sheet lies on the screen: the pixel of its origin, and how many pixels make a metre. */
export interface Sheet { x: number; y: number; k: number }

/** One set of pieces, drawn once for all the places it stands in. */
interface Company { stone?: THREE.InstancedMesh; depth?: THREE.InstancedMesh; glass?: THREE.InstancedMesh; flame?: THREE.InstancedMesh; at: THREE.Matrix4[]; pick: number[]; ball: THREE.Sphere; shown: number[]; key: string }
/** How far before its cut a drawing is looked at from. */
const EYE_OFF = 260
const LAMPS = 4
/** The sets that come down when a bay fails. */

export class Viewer {
  renderer!: THREE.WebGPURenderer
  scene = new THREE.Scene()
  overlay = new THREE.Scene()
  persp = new THREE.PerspectiveCamera(50, 1, 0.08, 900)
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 700)
  materials = new Materials()
  sun = new THREE.DirectionalLight(0xffffff, 1)
  sky = new THREE.HemisphereLight(0xffffff, 0x8a8478, 0)
  view: View = 'model'
  face: Face = 'free'
  bay?: Shape
  /** The part under a click, and the name of the place it stands in. */
  onPick?: (p: Part | null, place?: string, set?: string) => void
  onLock?: (locked: boolean) => void
  onLight?: (progress: number) => void
  /** A statue has been clicked. */
  onSaint?: (id: string) => void
  /** A line of the figure has been moved; `done` when it is let go. */
  onShape?: (p: Partial<BayDesign>, done: boolean) => void
  /** What to say beside the pointer about the line under it. */
  onGuide?: (g: { x: number; y: number; name: string; ratio: string; size: string; snapped: boolean; held: boolean } | null) => void
  /** For the ear and the guide: a stop on the way in, whether the walker is being led, a footfall, where they stand, and the room about them. */
  onRead?: (r: Reading | null, more?: number) => void
  onLed?: (on: Led | null) => void
  onStep?: () => void
  onPlace?: (p: { x: number; z: number; inside: number; yaw: number }) => void
  onSpace?: (s: ReturnType<Viewer['space']> & object) => void
  /** Set while the still renderer owns the canvas. */
  suspended = false

  private host: HTMLElement
  private group = new THREE.Group()
  private sets = new Map<string, Company>()
  readonly saints = new Saints(m => { if ((m as N).envNode !== this.materials.daylight) { (m as N).envNode = this.materials.daylight; m.needsUpdate = true } }, () => { this.sun.shadow.needsUpdate = true; this.invalidate(3) })
  /** The candles of the great statues: only those nearest the eye give light. */
  private tapers = Array.from({ length: 2 }, () => new THREE.PointLight('#ffb970', 0, 8, 2))
  private lamps = Array.from({ length: LAMPS }, () => new THREE.PointLight('#ffb066', 0, 60, 2))
  scope: Scope = 'church'
  /** Where a walker can stand. */
  private floor?: Ground
  private wires = new THREE.Group()
  private smith = new Hand()
  private painter = new Hand()
  /** The same building without its carving, for gathering bounced light quickly. */
  private plain = new THREE.Group()
  private ground: THREE.Mesh
  private turf = new Turf()
  private orbit!: OrbitControls
  private drawOrbit!: OrbitControls
  private design!: BayDesign
  private analysis?: Analysis
  private bays = 5
  private selected: Part | null = null
  private pipes = new Map<string, THREE.RenderPipeline>()
  private grid: LightProbeGrid | null = null
  private bake: { pass: number; at: number } | null = null
  private bakeWait = 0
  private keys = new Set<string>()
  private yaw = 0; private pitch = 0.12; private pos = new THREE.Vector3(0, EYE, 6); private vel = new THREE.Vector3()
  private dirty = 3
  private last = 0
  private sharp = 1
  private crash: { t: number; cause: PartId; sets: string[] } | null = null
  private exposure = uniform(1) as N
  private bloomed = uniform(0.3) as N; private contrast = uniform(1.12) as N
  private haze = uniform(0.012) as N
  private showForces = true; private showGeometry = true; private showWithin = true
  private framed = new Set<string>()
  private framedH = 1
  private wiresStale = true
  private doubleStale = true
  private wreck: { design: BayDesign; cause: PartId; made: Promise<Wreck> } | null = null
  private observer?: ResizeObserver
  time: SkyTime = { place: 'chartres', month: 6, day: 21, hour: 15 }

  constructor(host: HTMLElement) {
    this.host = host
    this.sun.castShadow = true
    const s = this.sun.shadow
    s.mapSize.set(4096, 4096); s.bias = -0.0004; s.normalBias = 0.035; s.autoUpdate = false; s.radius = 1.4
    ;(this.sun as N).colorNode = Fn(() => (this.materials.glass.sunColor as N).mul(this.materials.glass.tint((TSL as N).positionWorld)))()
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#8b8a6c', roughness: 1, transparent: true }))
    ;(this.ground.material as N).envNode = this.materials.heaven.mul(0.8)
    ;(this.ground.material as N).colorNode = meadow(this.turf.over)
    ;(this.ground.material as N).opacityNode = this.turf.fade; (this.ground.material as N).outputNode = this.turf.seen
    if (electric) (this.ground.material as N).emissiveNode = electric.glow((this.ground.material as N).colorNode.rgb, TSL.positionWorld, TSL.normalWorld)
    this.ground.position.y = -0.04; this.ground.receiveShadow = true
    this.scene.add(this.group, this.ground, this.sun, this.sun.target, this.sky, this.wires, this.plain, this.saints.group, ...this.lamps, ...this.tapers)
    if (this.bodies) this.scene.add(this.bodies.group)
    this.plain.visible = false
  }

  async init(size?: { pixelRatio?: number; shadow?: number }) {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter) throw new Error('webgpu')
    const L = adapter.limits
    this.renderer = new THREE.WebGPURenderer({
      antialias: false, powerPreference: 'high-performance',
      requiredLimits: { maxStorageBufferBindingSize: L.maxStorageBufferBindingSize, maxBufferSize: L.maxBufferSize, maxStorageBuffersPerShaderStage: L.maxStorageBuffersPerShaderStage },
    } as never)
    const r = this.renderer
    await r.init()
    if (!(r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend) throw new Error('webgpu')
    if (size?.shadow) this.sun.shadow.mapSize.set(size.shadow, size.shadow)
    this.sharp = size?.pixelRatio ?? Math.min(devicePixelRatio, 1.75); r.setPixelRatio(this.sharp)
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
    r.toneMapping = THREE.AgXToneMapping
    r.setClearColor(0, 0)
    this.host.append(r.domElement)
    r.domElement.tabIndex = 0
    this.orbit = new OrbitControls(this.persp, r.domElement)
    this.orbit.enableDamping = true; this.orbit.maxDistance = 420; this.orbit.minDistance = 2; this.orbit.maxPolarAngle = Math.PI * 0.55
    this.drawOrbit = new OrbitControls(this.ortho, r.domElement)
    this.drawOrbit.enableRotate = false; this.drawOrbit.screenSpacePanning = true; this.drawOrbit.enabled = false
    this.drawOrbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    for (const c of [this.orbit, this.drawOrbit]) c.addEventListener('change', () => this.move())
    this.listen(r.domElement); this.spade(r.domElement); this.compass(this.renderer.domElement); this.grasp(r.domElement)
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.host)
    this.resize()
    this.setTime(this.time)
    void paintSurfaces().then(() => { this.ready = true; this.invalidate(3) }, e => console.error(e))
    void r.setAnimationLoop(t => this.frame(t))
  }

  private stoned = ''
  /** Which stone is laid in each place. Only the colour of the stone changes, and then the light it throws back. */
  setStones(m: MasonryDesign | null) { const say = m ? JSON.stringify([stonesOf(m), m.course, m.vary, m.long, m.bond, m.drum, m.webCourse]) : ''; if (say !== this.stoned) { this.stoned = say; this.materials.setStones(m); this.relight(400); this.invalidate(6) } }

  private facing = ''
  private recut = latest((m: MasonryDesign | null) => repaint(m), across => { if (!this.gone) { this.materials.recut(across); this.invalidate(6) } })
  /** How the face of the stone is cut, laid and pointed. Null is the plain way. */
  setMasonry(m: MasonryDesign | null) { const say = JSON.stringify(m); if (say !== (this.facing || 'null')) { this.facing = say; this.recut(m) } }

  dispose() {
    this.gone = true; this.rig?.end(); this.tiles?.dispose(); this.smith.end(); this.painter.end(); this.glazier.end(); this.carver?.end(); this.press?.fill(null); this.materials.glass.stain.dispose()
    this.observer?.disconnect(); void this.renderer?.setAnimationLoop(null); void this.renderer?.dispose(); this.renderer?.domElement.remove()
  }
  /** Asks for more frames. Large changes keep drawing for a while, because new materials arrive when they have compiled. */
  invalidate(n = 2) { this.dirty = Math.max(this.dirty, n); if (n > 2) this.busy = performance.now() + 2500 }
  private busy = 0
  private move() {
    // A hill may stand where the eye would go.
    const s = this.bay?.site; if (s && s.land.form === 'real' && this.view !== 'walk' && !this.square) { const c = this.persp.position; if (Math.hypot(c.x, c.z) > 60) c.y = Math.max(c.y, s.height(c.x, c.z) + 2.5) }
    this.pace.moved = performance.now(); this.invalidate()
  }

  // ---- Building ----------------------------------------------------------------------------------
  /** True once the stone has its texture. */
  ready = false
  /** The bay is carved on another thread; the newest design always wins. */
  private shape = latest((a: { d: BayDesign; scope: Scope; bays: number; belfry: BelfryDesign | null; organ: OrganDesign | null }) => this.smith.run('shape', a.d, a.scope, a.bays, a.belfry, a.organ), (s, a) => this.show(s, a.d))
  private asked?: BayDesign
  setDesign(d: BayDesign, whole = false) {
    this.asked = d
    // A change of saints, or of what the windows tell, needs no new stone.
    if (!whole && this.bay && this.design && this.bay.scope === this.scope && !this.crash && (Object.keys(d) as (keyof BayDesign)[]).every(k => d[k] === this.design[k] || SAINTLY.has(k))) { const glass = d.pictures !== this.design.pictures; this.design = d; this.people(); if (glass) this.paintGlass(this.bay); this.lines(); this.invalidate(); return }
    this.shape({ d, scope: this.scope, bays: this.bays, belfry: this.belfry, organ: this.organ })
  }
  private people() { this.saints.set(this.bay!.scope !== 'bay' ? standing(this.bay!.niches, this.design) : [], this.design.statueAge) }
  /** Mosaics, once any are asked for. Their engine is fetched only then. */
  tiles?: Tiles
  onSurface?: (id: string) => void
  onTrouble?: (text: string) => void
  /** Set while a place for mosaic is being chosen, when a click chooses a surface instead of a part. */
  laying = false
  private asking = false; private wanted: Placement[] = []
  setMosaic(value: Placement[], use = value.length > 0) {
    this.wanted = value
    if (this.tiles) return this.tiles.set(value)
    if (!use || this.asking) return
    this.asking = true
    void import('./tiles').then(({ Tiles }) => {
      if (this.gone) return
      const t = this.tiles = new Tiles(() => this.invalidate(4), e => { console.error(e); this.onTrouble?.('A mosaic could not be laid.') })
      t.value = this.wanted; this.group.add(t.group); this.scene.add(t.rim)
      if (this.bay && this.design) t.build(this.bay, this.design)
      this.onTiles?.()
    }, e => { this.asking = false; console.error(e); this.onTrouble?.('The mosaics could not be loaded.') })
  }
  onTiles?: () => void
  onBuilt?: () => void
  private gone = false
  /** Brings the eye before a surface, as it does before a statue. */
  seek(id: string) {
    if (this.view !== 'model') return
    const s = this.tiles?.stand(id, this.persp.position, this.persp.fov); if (!s) return
    this.orbit.target.copy(s.to); this.persp.position.copy(s.from); this.orbit.update(); this.closeup = indoors(this.bay!, s.from.x, s.from.y, s.from.z); this.mood(); this.invalidate(4)
  }
  private belfry: BelfryDesign | null = null
  /** Hangs a belfry in the west towers. */
  setBelfry(b: BelfryDesign | null) { if (b === this.belfry) return; this.belfry = b; if (this.asked) this.setDesign(this.asked, true) }

  /** Builds a belfry that is only being considered, and puts the chosen one back when given nothing. */
  private trial = false
  tryBelfry(d: BayDesign | null, b: BelfryDesign | null) {
    if (d && b && !this.crash) { this.trial = true; this.shape({ d, scope: this.scope, bays: this.bays, belfry: b, organ: this.organ }) }
    else if (this.trial) { this.trial = false; if (this.asked) this.setDesign(this.asked, true) }
  }
  /** Brings the eye before the west towers, or in beside the greatest bell. */
  seekBelfry(where: 'towers' | 'bells') {
    const s = this.bay; if (!s || s.scope !== 'church' || this.view !== 'model') return
    const l = s.plan, g = l.g, low = g.wallTop, top = l.towerTop + l.spire, tall = top - low + 8, far = Math.max(l.towerOut * 3.4, (tall / 2 / Math.tan((this.persp.fov * Math.PI) / 360)) * 1.12)
    const great = where === 'bells' ? s.bells?.[0] : undefined
    if (great) {
      const t = belfryTowers(withStage(this.design, this.belfry)).find(t => t.id === great.tower)!, r = t.inside / 2 - 0.45
      this.chamber = { x: t.x, z: t.z, half: t.inside / 2, low: t.floor - 1, high: t.top }
      this.orbit.target.set(great.x, great.y - 0.9, great.z); this.persp.position.set(t.x - r * Math.sign(t.x), great.y + 0.5, t.z + r)
    } else { this.orbit.target.set(0, (low + top) / 2, l.west); this.persp.position.set(far * 0.36, (low + top) / 2 + tall * 0.04, l.west + far) }
    this.orbit.update(); this.closeup = this.amongBells(); this.mood(); this.invalidate(4)
  }
  private chamber: { x: number; z: number; half: number; low: number; high: number } | null = null
  /** Whether the eye is in the dark with the bells, where it needs a lantern. */
  private amongBells() { const c = this.chamber, p = this.persp.position; return !!c && Math.abs(p.x - c.x) < c.half && Math.abs(p.z - c.z) < c.half && p.y > c.low && p.y < c.high }
  private swung: { from: number; still: { pos: Float32Array; nor: Float32Array }; mesh: THREE.BufferGeometry } | null = null
  /** Lets the bells swing, each at its own pace, or brings them to rest. */
  swing(on: boolean) {
    const g = this.sets.get('belfry')?.stone?.geometry, s = this.swung
    if (s) { const same = g === s.mesh; if (same) { (g.attributes.position.array as Float32Array).set(s.still.pos); (g.attributes.normal.array as Float32Array).set(s.still.nor); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true }; this.swung = null; this.invalidate() }
    if (on && g && this.bay?.bells?.length && !this.crash) this.swung = { from: performance.now(), still: { pos: (g.attributes.position.array as Float32Array).slice(), nor: (g.attributes.normal.array as Float32Array).slice() }, mesh: g }
  }
  private rock(now: number) {
    const s = this.swung, g = this.sets.get('belfry')?.stone?.geometry; if (!s) return
    if (g !== s.mesh || this.crash) { this.swung = null; return }
    const P = g.attributes.position, N = g.attributes.normal, pos = P.array as Float32Array, nor = N.array as Float32Array, t = (now - s.from) / 1000, grown = Math.min(1, t / 5)
    for (const b of this.bay!.bells ?? []) {
      // A ringer brings a bell up little by little.
      if (!b.period) continue
      const a = b.angle * grown * Math.sin((2 * Math.PI * t) / b.period), c = Math.cos(a), q = Math.sin(a), i = b.way === 'x' ? 0 : 2, k = b.way === 'x' ? b.x : b.z
      for (let v = b.first * 3, e = (b.first + b.count) * 3; v < e; v += 3) { const u = s.still.pos[v + i] - k, h = s.still.pos[v + 1] - b.y; pos[v + i] = k + u * c - h * q; pos[v + 1] = b.y + u * q + h * c; const n = s.still.nor[v + i], m = s.still.nor[v + 1]; nor[v + i] = n * c - m * q; nor[v + 1] = n * q + m * c }
    }
    P.needsUpdate = N.needsUpdate = true; this.invalidate(1)
  }

  // ---- Electric light ------------------------------------------------------------------------------
  private lighting: LightingDesign | null = null
  private rig = electric && new Rig(electric, () => { this.fittings(); this.mood(); this.invalidate(3) })
  private bodies = electric && new Bodies()
  onLights?: (l: Lights | null) => void
  /** A fitting has been clicked while the lights are being set. */
  onLamp?: (id: string) => void
  /** A point on the stone has been chosen for a light to shine on. */
  onAim?: (at: [number, number, number]) => void
  setLighting(x: LightingDesign | null) { if (x === this.lighting || !this.rig) return; this.lighting = x; this.rig.onChange = l => this.onLights?.(l); if (this.bay) this.rig.set(x, this.design, this.bay) }
  private fittings() { const x = this.lighting; if (!this.bodies) return; this.bodies.group.visible = !!x && !!this.rig!.lamps.length && !this.crash; if (x) this.bodies.set(this.rig!.lamps, g => levelOf(x, g)); if (this.rigging) this.lines() }
  private rigging: { group: string | null; lamp: string | null; aim: boolean } | null = null
  /** While the lights are being set, a click finds a fitting, and the beams of the chosen ones are drawn. */
  setRigging(r: Viewer['rigging']) { this.rigging = r; if (this.renderer) this.renderer.domElement.style.cursor = r?.aim ? 'crosshair' : ''; if (this.bay) this.lines(); this.invalidate() }
  private metered = false
  /** Shows every surface in the colours of a light meter. */
  setMeter(on: boolean) { if (on !== this.metered) { this.metered = on; this.invalidate(4) } }
  private rays() {
    const r = this.rigging, out: number[] = [], faint: number[] = []; if (!r || !this.rig) return
    for (const l of this.rig.lamps) {
      const one = l.id === r.lamp; if (!one && (r.lamp || l.group !== r.group)) continue
      const o = new THREE.Vector3(...l.at), d = new THREE.Vector3(...l.aim), e = new THREE.Vector3(...l.side), h = d.clone().cross(e), far = Math.min(this.rig.reaches(l), 60), q = this.lighting!.groups.find(g => g.id === l.group)!
      out.push(...l.at, ...o.clone().addScaledVector(d, far).toArray())
      if (l.hook === undefined && l.fixture !== 'bollard') { const a = Math.min(75, across(l.web, 0.5, 0) / 2) * (Math.PI / 180), b = Math.min(75, across(l.web, 0.5, Math.PI / 2) / 2) * (Math.PI / 180), at = (i: number) => { const f = (i / 32) * 2 * Math.PI; return o.clone().addScaledVector(d, far).addScaledVector(e, Math.cos(f) * Math.tan(a) * far).addScaledVector(h, Math.sin(f) * Math.tan(b) * far) }; for (let i = 0; i < 32; i++) { (one || q.every > 0 ? faint : out).push(...at(i).toArray(), ...at(i + 1).toArray()); if (i % 8 === 0) faint.push(...l.at, ...at(i).toArray()) } }
    }
    for (const [p, op] of [[out, 0.9], [faint, r.lamp ? 0.55 : 0.22]] as const) if (p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const k = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: op, depthTest: false })); k.renderOrder = 9; this.overlay.add(k) }
  }
  /** The fitting nearest to a click, if one is near enough. */
  private lampAt(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(); let best: string | null = null, near = 16
    for (const l of this.rig!.lamps) { v.set(...l.at).project(this.camera); if (v.z > 1) continue; const d = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY); if (d < near) { near = d; best = l.id } }
    return best
  }
  /** Brings the eye to where the light can be judged. */
  seekLight(where: 'nave' | 'vault' | 'altar' | 'aisle' | 'front' | 'east') {
    const s = this.bay; if (!s || s.scope !== 'church' || this.view !== 'model') return
    const l = s.plan, g = l.g, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), [from, to] = { nave: [V(0, 2.2, l.west - 2.5), V(0, g.H * 0.36, l.west - 26)], vault: [V(0, 1.7, l.corner + g.L * 1.5), V(0, g.H * 0.8, l.corner + g.L * 1.5 - 9)], altar: [V(0, 2.2, -l.corner), V(0, 4.5, altarZ(s))], aisle: [V(g.a + g.A / 2, 1.8, l.west - g.L * 1.4), V(g.a + g.A / 2, 4.2, l.west - g.L * 1.4 - 14)], front: [V(l.towerOut * 1.5, 3.2, l.west + l.towerTop * 1.35), V(0, l.towerTop * 0.52, l.west)], east: [V(l.round * 0.9, 5, -l.round - 42), V(0, g.H * 0.62, -l.east)] }[where]
    this.orbit.target.copy(to); this.persp.position.copy(from); this.orbit.update(); this.closeup = indoors(s, from.x, from.y, from.z); this.mood(); this.invalidate(4)
  }

  private organ: OrganDesign | null = null
  /** Sets an organ in the church, or takes it out. */
  setOrgan(o: OrganDesign | null) { this.organ = o; if (this.asked) this.setDesign(this.asked, true) }
  /** Brings the eye before the organ, from the floor of the nave or, for a high one, from the air across from it. */
  seekOrgan() {
    const s = this.bay; if (!s || s.scope !== 'church' || !this.organ || this.view !== 'model') return
    const l = layoutOrgan(this.organ, this.design, s.plan), g = s.plan.g, west = this.organ.place === 'west', far = west ? Math.max(l.main.crowned, l.main.width) * 1.75 : g.a * 1.55, up = l.at.y + l.main.crowned * 0.45, dx = Math.sin(l.turn), dz = Math.cos(l.turn)
    this.orbit.target.set(l.at.x, up, l.at.z); this.persp.position.set(l.at.x + dx * far, west ? up * 0.8 : up - 1, l.at.z + dz * far); this.orbit.update(); this.closeup = indoors(s, this.persp.position.x, this.persp.position.y, this.persp.position.z); this.mood(); this.invalidate(4)
  }

  // ---- The ground -------------------------------------------------------------------------------
  private lie: LandDesign | null = null
  private terrain?: Terrain
  /** Hand work that left here and has yet to come back as part of the land. */
  private sent?: string
  /** A stroke has ended: the hand work as it now lies. */
  onLand?: (moved: string) => void
  /** Shapes the ground about the church. Null is the open meadow. */
  setLand(l: LandDesign | null) {
    const was = this.lie; this.blank = l ?? undefined; this.lie = l && !isLevel(l) ? l : null; if (!this.bay || (!was && !this.lie)) return
    this.survey(); this.seat({ d: this.design, l: this.lie }); this.settleGround()
  }
  /** Works out the ground for the church that stands now. */
  private survey() {
    const s = this.bay!, l = s.scope === 'church' ? this.lie : null
    if (!l) { s.site = undefined; if (this.terrain) { this.terrain.dispose(); this.terrain = undefined; this.dug = '?'; this.dig(s) } this.ground.position.y = -0.04; this.ground.castShadow = false; this.roam(); return }
    const kept = this.terrain && (this.stroke || this.sent === l.moved) ? this.terrain.site.moved : undefined, site = s.site = new Site(l, s.plan, this.design.soil, kept); if (!this.stroke) this.sent = undefined
    if (this.terrain?.fits(site)) { this.terrain.site = site; this.terrain.draw() } else { this.terrain?.dispose(); this.terrain = new Terrain(site) }
    this.ground.geometry = this.terrain.geometry; this.ground.position.y = 0; this.ground.castShadow = true; this.roam()
    // Real hillsides keep their grass where a fresh bank of the same earth would not.
    this.turf.set(this.design.soil, Math.max(steepest(this.design.soil), l.form === 'real' ? 1.1 : 0))
  }
  /** How far the camera may stand off and how far it sees, for the size of this church alone. */
  private room = [420, 900]
  /** Sets how far the eye and the camera may go: further where there is a country to look at. */
  private roam() {
    const far = this.terrain ? reachOf(this.terrain.site) : 400, wide = far > 500, sight = Math.max(this.room[1], wide ? far * 2.6 : 0); this.turf.reach(far); if (this.orbit) this.orbit.maxDistance = Math.max(this.room[0], wide ? 2400 : 0)
    if (this.persp.far !== sight) { this.persp.far = sight; this.persp.updateProjectionMatrix() }
  }
  /** After the ground has moved, the shadows, the drawings and the walker follow. */
  private settleGround() {
    if (!this.bay) return
    this.castSun(); this.lines(); if (this.view === 'walk') this.footing(); this.invalidate(4)
  }
  private seat = latest((a: { d: BayDesign; l: LandDesign | null; fallen?: boolean }) => (a.l ? this.smith.run('podium', a.d, a.l, !!a.fallen) : Promise.resolve(null)), (p: Packed | null, a) => {
    if (a.l !== this.lie || !this.bay || !!this.crash !== !!a.fallen) return
    this.base = p; this.carry(this.bay); this.muster(this.bay, 'podium'); this.dress(); this.castSun(); this.wiresStale = true; this.invalidate(4)
  })
  private base: Packed | null = null
  /** Gives a building the platform it stands on. */
  private carry(s: Shape) { if (this.base && this.lie && s.scope === 'church') { s.stone.podium = this.base; s.places.podium = [{ x: 0, z: 0, turn: 0, id: 'podium' }] } else { delete s.stone.podium; delete s.places.podium } }
  /** The ground for the still renderer, or null where it is the open meadow. */
  earth() { return this.terrain?.still() ?? null }

  private inHand: Hold | null = null
  /** Puts a tool for shaping the ground in the hand, or takes it away. `open` shows the lines of equal height. */
  setSpade(h: Hold | null, open: boolean) {
    this.inHand = h; this.turf.lines = open; if (!this.orbit) return
    // With a tool in the hand the right button turns the view.
    this.orbit.mouseButtons = h ? { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } as never : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    if (!h) { this.stroke = null; this.wipe(); this.onGuide?.(null) } this.renderer.domElement.style.cursor = h ? 'crosshair' : ''; this.invalidate()
  }
  private wipe() { for (const c of [...this.ring.children]) disposeGroup(c) }
  private ring = Object.assign(new THREE.Group(), { userData: { keep: true } })
  private stroke: { from: [number, number]; level: number; at: [number, number] | null; changed: boolean } | null = null
  private pointer: { x: number; y: number; alt: boolean; shift: boolean } | null = null
  /** Ground that is still open meadow becomes a site the moment it is touched. */
  private turfed() { if (this.terrain || !this.bay || this.bay.scope !== 'church') return this.terrain; const s = new Site({ ...this.blank!, moved: '' }, this.bay.plan, this.design.soil); this.terrain = new Terrain(s); this.bay.site = s; this.ground.geometry.dispose(); this.ground.geometry = this.terrain.geometry; this.ground.position.y = 0; this.ground.castShadow = true; this.turf.set(this.design.soil, steepest(this.design.soil)); return this.terrain }
  /** The land as chosen, kept also while it is level. */
  blank?: LandDesign
  private aimAt(p: { x: number; y: number }): [number, number] | null {
    const s = this.bay?.site
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((p.x - r.left) / r.width) * 2 - 1, 1 - ((p.y - r.top) / r.height) * 2), this.persp)
    const level = s ? null : ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()), q: [number, number] | null = s ? strike(s, ray.ray.origin, ray.ray.direction) : level && [level.x, level.z]; return q && Math.max(Math.abs(q[0]), Math.abs(q[1])) < HALF - 8 ? q : null
  }
  private spade(el: HTMLCanvasElement) {
    const ready = () => this.inHand && this.view === 'model' && !this.crash && !this.suspended && this.bay?.scope === 'church' && this.blank, note = (e: PointerEvent) => { this.pointer = { x: e.clientX, y: e.clientY, alt: e.altKey, shift: e.shiftKey }; this.invalidate() }
    const end = (keep: boolean) => {
      const k = this.stroke, t = this.terrain; this.stroke = null; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', key, true); if (!k || !t) return
      if (keep && this.inHand?.tool === 'ramp' && k.at && Math.hypot(k.at[0] - k.from[0], k.at[1] - k.from[1]) > 4) { t.draw(ramp(t.site, k.from, k.at, this.inHand.size)); k.changed = true }
      // A quick tap still does a moment's work.
      if (!k.changed && keep && k.at && this.inHand && this.inHand.tool !== 'ramp') { t.draw(press(t.site, this.inHand, k.at[0], k.at[1], k.level, 0.1)); k.changed = true }
      if (k.changed) { this.sent = pack(t.site.moved); this.onLand?.(this.sent) } this.invalidate(3)
    }
    const up = () => end(true), key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(this.inHand?.tool !== 'ramp') } }
    el.addEventListener('pointermove', e => { if (ready()) note(e) }); el.addEventListener('pointerleave', () => { if (!this.stroke) { this.pointer = null; this.invalidate() } })
    this.host.addEventListener('pointerdown', e => {
      if (e.target !== el || e.button !== 0 || !e.isPrimary || !ready()) return
      e.stopImmediatePropagation(); e.preventDefault(); note(e); const q = this.aimAt(this.pointer!), t = q && this.turfed(); if (!q || !t) return
      try { el.setPointerCapture(e.pointerId) } catch { /* a pointer that has gone already */ }
      this.stroke = { from: q, level: t.site.natural(...q), at: q, changed: false }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', key, true)
    }, true)
  }
  /** One moment of work: the tool follows the pointer and goes on working while it is held still. */
  private toil(dt: number) {
    const h = this.inHand, p = this.pointer; this.wipe(); if (!h || this.view !== 'model' || this.crash) return
    if (!p) { this.onGuide?.(null); return }
    const q = this.aimAt(p), k = this.stroke; if (!q) { this.onGuide?.(null); if (k) k.at = null; return }
    const tool = p.shift && h.tool !== 'ramp' ? 'smooth' : p.alt && h.tool === 'raise' ? 'lower' : p.alt && h.tool === 'lower' ? 'raise' : h.tool
    if (k) { k.at = q; if (tool !== 'ramp' && this.terrain) { this.terrain.draw(press(this.terrain.site, { ...h, tool }, q[0], q[1], k.level, dt)); k.changed = true; this.sun.shadow.needsUpdate = true; this.invalidate(3) } }
    const s = this.bay!.site ?? null, y = (x: number, z: number) => (s ? s.height(x, z) : 0) + 0.15, pts: THREE.Vector3[] = [], r = h.size / 2
    if (tool === 'ramp' && k) { const [a, b] = [k.from, q], n = 40, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (-(b[1] - a[1]) / l) * r, oz = ((b[0] - a[0]) / l) * r, ya = s!.natural(...a), yb = s!.natural(...b); for (const w of [1, -1]) for (let i = 0; i < n; i++) for (const t of [i / n, (i + 1) / n]) pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t + ox * w, ya + (yb - ya) * t + 0.15, a[1] + (b[1] - a[1]) * t + oz * w)) }
    else for (let i = 0; i < 72; i++) for (const a of [(i / 72) * Math.PI * 2, ((i + 1) / 72) * Math.PI * 2]) { const x = q[0] + Math.cos(a) * r, z = q[1] + Math.sin(a) * r; pts.push(new THREE.Vector3(x, y(x, z), z)) }
    this.ring.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), this.chalk)); if (!this.ring.parent) this.overlay.add(this.ring)
    const H = s ? s.natural(...q) : 0, say = (v: number) => `${Math.abs(v).toFixed(1)} m ${v < 0 ? 'below' : 'above'} the church floor`, NAME = { raise: 'Raise', lower: 'Dig', smooth: 'Smooth', level: 'Level', ramp: 'Ramp', terrace: 'Terraces', settle: 'Let it slide' }
    if (tool === 'ramp' && k) { const l = Math.hypot(q[0] - k.from[0], q[1] - k.from[1]), g = l > 1 ? Math.abs(H - k.level) / l : 0; this.onGuide?.({ x: p.x, y: p.y, name: `Ramp, ${l.toFixed(0)} m long`, ratio: g > 0.005 ? `1 in ${(1 / g).toFixed(0)}` : 'Level', size: `${h.size} m wide`, snapped: false, held: true }) }
    else this.onGuide?.({ x: p.x, y: p.y, name: NAME[tool], ratio: say(H), size: k && tool === 'level' ? `Levelling to ${say(k.level)}` : `${h.size} m across`, snapped: false, held: !!k })
  }
  private chalk = new THREE.LineBasicMaterial({ color: '#ffe2a0', depthTest: false, transparent: true, opacity: 0.95 })

  private dug = ''
  /** Whether the paving lies open over a crypt that has fallen in. */
  private opened = false
  /** Opens the ground over a crypt. */
  private dig(s: Shape, fallen = false) {
    // A church on a platform has the opening in its paving, which is laid again.
    if (this.lie && s.scope === 'church') { if (fallen !== this.opened) { this.opened = fallen; this.seat({ d: this.design, l: this.lie, fallen }) } return }
    const c = s.scope === 'church' ? s.plan.crypt : null, holes = c ? [...pits(c, s.plan), ...(fallen && c.ring ? [sunk(c, s.plan)] : [])] : [], key = holes.flat().map(p => p.map(v => v.toFixed(2)).join()).join(' '); if (key === this.dug) return
    this.dug = key; this.ground.geometry.dispose()
    const disc = new THREE.Shape(Array.from({ length: 64 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return new THREE.Vector2(Math.cos(a) * 400, Math.sin(a) * 400) })); for (const h of holes) disc.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))))
    this.ground.geometry = new THREE.ShapeGeometry(disc).rotateX(-Math.PI / 2)
  }
  private show(shape: Shape, d: BayDesign) {
    this.reset()
    this.design = d; this.bay = shape; this.wreck = null; this.carry(shape)
    this.muster(shape)
    this.survey(); this.dig(shape); if (this.lie) this.seat({ d, l: this.lie }); this.materials.indoors.set(shape); this.materials.gloom.set(shape, d); const room = this.space(); if (room) this.onSpace?.(room)
    if (this.led) { if (this.led.kind === 'climb' || this.led.kind === 'maze') this.lead(null); else this.led.list = this.stops(this.led.kind, shape) }
    this.ascent = undefined; this.footing()
    const big = shape.fitted.lamps.filter(l => !l.small); big.slice(0, LAMPS).forEach((l, i) => { this.lamps[i].position.set(l.x, l.y, l.z); this.lamps[i].intensity = l.power * 26 })
    for (let i = big.length; i < LAMPS; i++) this.lamps[i].intensity = 0
    this.windows()
    if (this.rig && this.lighting) this.rig.set(this.lighting, d, shape)
    this.assemble(); this.people(); if (this.tiles) { this.tiles.build(shape, d); this.onBuilt?.() }
    // A building that has grown or shrunk a good deal is stepped back from, or drawn nearer to.
    if (this.held) this.framedH = this.extent()
    else if (!this.trial && Math.abs(this.extent() / this.framedH - 1) > 0.12) { this.framed.clear(); if (this.view !== 'walk' || !this.framedH) this.home() }
  }

  /** Gives every set its meshes, and keeps those that still fit. */
  private muster(s: Shape, only?: string) {
    for (const [name, c] of this.sets) if (!s.places[name]) { this.dismiss(c); this.sets.delete(name) }
    for (const [name, at] of Object.entries(s.places)) {
      if (only && name !== only) continue
      let c = this.sets.get(name)
      if (c && c.at.length !== at.length) { this.dismiss(c); c = undefined }
      if (!c) { c = { at: [], pick: [], ball: new THREE.Sphere(), shown: [], key: '' }; this.sets.set(name, c) }
      c.at = at.map(placeMatrix); c.pick = at.map((p, i) => p.pane ?? i); c.key = ''
      const wear = (k: 'stone' | 'glass' | 'flame', p: Packed | undefined, material: THREE.Material) => {
        let m = c![k]
        if (!p) { if (m) { m.geometry.dispose(); m.dispose(); m.removeFromParent(); c![k] = undefined } return }
        const g = toGeometry(p); if (k === 'glass') g.setAttribute('pick', new THREE.InstancedBufferAttribute(new Float32Array(at.length), 1).setUsage(THREE.DynamicDrawUsage))
        if (m) { m.geometry.dispose(); m.geometry = g } else {
          m = c![k] = new THREE.InstancedMesh(g, material, at.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = k === 'stone'; m.name = name; this.group.add(m)
        }
        m.boundingSphere = null; m.boundingBox = null
        return g
      }
      const g = wear('stone', s.stone[name], this.materials.stone); wear('glass', s.glass[name], this.materials.pane()); wear('flame', s.flame[name], this.materials.flame)
      if (g) {
        if (!c.depth) { c.depth = new THREE.InstancedMesh(g, this.materials.depth, at.length); c.depth.frustumCulled = false; c.depth.renderOrder = -1; this.group.add(c.depth) }
        c.depth.geometry = g; c.depth.instanceMatrix = c.stone!.instanceMatrix; g.computeBoundingSphere(); c.ball.copy(g.boundingSphere!)
      } else { const any = c.glass ?? c.flame; if (any) { any.geometry.computeBoundingSphere(); c.ball.copy(any.geometry.boundingSphere!) } }
    }
  }
  private dismiss(c: Company) { for (const m of [c.stone, c.glass, c.flame, c.depth]) if (m) { if (m !== c.depth) m.geometry.dispose(); m.dispose(); m.removeFromParent() } }

  private sight = new THREE.Frustum()
  /** Sends out only the copies that can be seen. The sun, when it draws its shadow, must see them all. */
  private send(everyone: boolean) {
    const cam = this.camera; cam.updateMatrixWorld()
    this.sight.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem)
    const ball = new THREE.Sphere()
    for (const c of this.sets.values()) {
      const shown: number[] = []
      c.at.forEach((m, i) => { if (everyone || this.crash || this.sight.intersectsSphere(ball.copy(c.ball).applyMatrix4(m))) shown.push(i) })
      const key = shown.length === c.at.length ? 'all' : shown.join()
      if (key === c.key) continue
      c.key = key; c.shown = shown
      for (const m of [c.stone, c.glass, c.flame]) if (m) { shown.forEach((k, i) => m.setMatrixAt(i, c.at[k])); m.count = shown.length; m.instanceMatrix.needsUpdate = true }
      if (c.depth) c.depth.count = shown.length
      const pick = c.glass?.geometry.attributes.pick as THREE.InstancedBufferAttribute | undefined
      if (pick) { shown.forEach((k, i) => pick.setX(i, c.pick[k])); pick.needsUpdate = true }
    }
  }

  private painted: string[] = []
  /** Light is gathered only through finished glass. */
  private painting = false
  /** Repaints only the pictures that have changed, and lets the old glass stand until the new is ready. */
  private paintGlass = latest(async (s: Shape) => {
    const total = Object.values(s.sheets).reduce((n, x) => n + x.count, 0), kind = this.design.glass, G = this.materials.glass
    if (G.stack.image.depth !== total) this.painted = []
    G.room(total)
    const jobs = Object.entries(s.windows).flatMap(([pane, plan]) => Array.from({ length: s.sheets[pane].count }, (_, i) => {
      const pictures = picturesFor(s, pane, i, this.design.pictures), key = JSON.stringify([kind, pane, i, pictures, plan.half, plan.sill, plan.spring, plan.lancets, plan.roses, plan.petals, plan.holes], (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v))
      return { layer: s.sheets[pane].base + i, plan: plan as TraceryPlan, seed: s.sheets[pane].base + i * 3 + 3, pictures, key }
    })).filter(j => this.painted[j.layer] !== j.key)
    if (!jobs.length) return
    // Two pairs of hands: the light has first call on neither.
    const work = async (h: Hand) => { for (let j = jobs.shift(); j; j = jobs.shift()) { const data = await h.run('window', j.plan, kind, j.seed, j.pictures); if (this.bay !== s) return; G.paint(j.layer, data); this.painted[j.layer] = j.key; this.stained = false; this.invalidate(3) } }
    this.painting = true
    try { await Promise.all([this.painter, this.glazier].map(work)) } finally { this.painting = false }
    this.relight(300)
    this.stained = false; this.invalidate(3)
  }, () => {})
  private glazier = new Hand()
  /** False when the sun has yet to look at the glass again. */
  private stained = false
  private windows() { this.paintGlass(this.bay!) }

  /** What is shown, and the design to show it with. */
  setScope(s: Scope, d: BayDesign) { if (s === this.scope) return; this.scope = s; this.framed.clear(); this.settled = false; this.reset(); this.setDesign(d, true) }
  /** Whether the walker has been put at the door. */
  private settled = false
  setBays(n: number) { if (n === this.bays) return; this.bays = n; if (this.scope === 'bay' && this.asked) { this.framed.clear(); this.setDesign(this.asked, true) } }
  get bayCount() { return this.bays }

  private assemble() {
    this.materials.glass.stain.hang([...this.sets.values()].flatMap(c => (c.glass ? [{ geometry: c.glass.geometry, at: c.at }] : [])))
    this.dress(); this.lines()
    this.wiresStale = this.doubleStale = true; this.useful = null; this.askedDouble = undefined
    this.castSun(); this.relight(500)
    if (this.cutter) this.aim()
    if (!this.framed.has(this.aspect) || (this.view === 'walk' && !this.settled)) this.home()
    if (this.view === 'walk') this.double(this.design)
    this.invalidate(4)
  }

  /** Gives the building the material that suits the current view. */
  private dress() {
    const drawing = isDrawing(this.view), wire = this.view === 'wire', M = this.materials, down = !!this.crash
    for (const [name, c] of this.sets) {
      const end = name === 'end', on = !wire && (!end || this.view === 'walk'), broken = down && !!this.crash!.sets.includes(name)
      if (c.stone) { c.stone.visible = on; c.stone.material = drawing ? M.drawn : broken ? M.rubble : M.stone }
      if (c.depth) c.depth.visible = on && !drawing && !broken
      if (c.glass) { c.glass.visible = on; c.glass.material = drawing ? M.drawnGlass : M.pane(broken) }
      if (c.flame) c.flame.visible = on && !drawing && !broken
    }
    this.ground.visible = this.view === 'model' || this.view === 'walk'
    this.wires.visible = wire; this.saints.group.visible = !drawing && !wire && !(down && (this.crash!.cause === 'tower' || this.crash!.cause === 'spire'))
    ;(this.scene as N).backgroundNode = drawing || wire ? null : this.heaven?.node ?? null
  }

  setAnalysis(a: Analysis) {
    this.analysis = a; this.lines(); this.paint(); this.invalidate()
    clearTimeout(this.omen); if (a.status === 'fails') this.omen = setTimeout(() => this.foresee(a.worst.part), 400)
  }
  private omen?: ReturnType<typeof setTimeout>
  /** Points out some parts, and the outlines that the given choices shape. */
  setHint(h: { parts: Part[]; keys: (keyof BayDesign)[] } | null) { this.hint = h; this.lines(); this.paint(); this.invalidate() }
  private hint: { parts: Part[]; keys: (keyof BayDesign)[] } | null = null
  /** Frames the one part that the controls are shaping. */
  single(o: Own | null) { this.sole = o; this.lines(); this.invalidate() }
  private sole: Own | null = null
  private frameSole() {
    const o = this.sole, s = this.bay!; if (!o) return
    for (const [name, at] of Object.entries(s.places)) {
      const place = baseOf(name) === o.set ? at.find(p => p.id === o.place) : undefined, g = this.sets.get(name)?.stone?.geometry; if (!place || !g) continue
      if (!g.boundingBox) g.computeBoundingBox()
      const b = g.boundingBox!, size = b.getSize(new THREE.Vector3()).addScalar(0.15), box = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), mid = b.getCenter(new THREE.Vector3()); box.translate(mid.x, mid.y, mid.z)
      const line = new THREE.LineSegments(box, new THREE.LineBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.8, depthTest: false })); line.applyMatrix4(placeMatrix(place)); line.renderOrder = 9
      const group = new THREE.Group(); group.add(line); this.overlay.add(group); return
    }
  }
  select(p: Part | null) { this.selected = p; this.paint(); this.invalidate() }
  setOverlays(o: { forces: boolean; geometry: boolean; within: boolean }) { this.showForces = o.forces; this.showGeometry = o.geometry; this.showWithin = o.within; this.lines(); this.paint(); this.invalidate() }

  private paint() {
    const worst = new Map<Part, 'risk' | 'fails'>(), under: Record<PartId, Part> = { vault: 'vault', flyer: 'flyer', buttress: 'buttress', pier: 'pier', wall: 'wall', ground: 'floor', crossing: 'crossing', tower: 'tower', spire: 'spire', fleche: 'spire', crypt: 'crypt', footing: 'crypt', niche: 'chapel', aisle: 'aisle', dome: 'dome' }
    if (this.showForces) for (const c of this.analysis?.checks ?? []) if (c.status !== 'stands' && worst.get(under[c.part]) !== 'fails') worst.set(under[c.part], c.status)
    for (const p of PARTS) {
      const s = worst.get(p), on = p === this.selected, lit = this.hint?.parts.includes(p)
      this.materials.mark(p, lit ? '#8cc8ff' : on ? '#5aa9ff' : s ? STATUS_COLOR[s] : '#ffffff', lit ? 0.85 : this.view === 'walk' ? 0 : on ? 0.55 : s ? (isDrawing(this.view) ? 0.6 : 0.5) : 0)
    }
  }

  private lines() {
    for (const c of [...this.overlay.children]) if (!c.userData.keep) disposeGroup(c)
    if (!this.bay || this.crash) return
    if (this.hint?.keys.length) { const t = traceLines(this.bay, this.hint.keys, isDrawing(this.view) || this.view === 'wire'); if (t) this.overlay.add(t) }
    if (this.view === 'walk') return
    if (this.view === 'model') this.rays()
    this.frameSole()
    const g = this.bay.dims, plan = this.view === 'plan', z = this.front, church = this.bay.scope !== 'bay', cut = this.cutter
    if (this.showGeometry && church && plan) this.overlay.add(planLines(this.bay.plan))
    if (this.showGeometry && this.ruled) this.overlay.add(geometryLines(this.design, g, this.sheet, z, this.reach, this.held?.guide.id ?? this.under ?? this.hint?.keys.find(k => k.startsWith('figure'))))
    if (isDrawing(this.view) && this.ruled) this.overlay.add(drawnLines(readDrawn(this.design.drawn), g, this.sheet as Paper, z, this.draft))
    if (plan && !(cut?.view === 'plan' && heightAt(cut.y, this.bay.plan) > g.spring)) this.overlay.add(ribLines(this.bay))
    if (this.bay.site && (isDrawing(this.view) || (this.view === 'wire' && this.square))) this.overlay.add(landLines(this.shapes(this.bay.site)))
    if (this.showWithin && this.bayCut && this.analysis?.within.length && (this.view === 'section' || this.view === 'wire') && this.sheet === 'section') this.overlay.add(withinShapes(this.analysis, z))
    if (this.showForces && this.bayCut && this.analysis && !plan && this.sheet !== 'elevation') this.overlay.add(thrustLines(this.analysis, z, this.view === 'section' ? 3.2 : 2.6))
  }

  private drawnLand: { site: Site; key: string; made: { thin: number[]; bold: number[]; done: number[]; found: number[] } } | null = null
  /** The ground as the drawing in hand shows it, kept until either changes. */
  private shapes(site: Site) {
    const c = this.cutter
    if (c && c.view !== 'plan') {
      const turn = c.view === 'section' ? c.cut.turn : c.turn, { look, right } = waysOf(turn), near = c.view === 'section' ? undefined : Math.max(...site.outline.map(p => -p[0] * look[0] - p[1] * look[1])) + 0.3
      const at: [number, number] = c.view === 'section' ? [metresAt(c.cut.x, this.bay!.plan), metresAt(c.cut.z, this.bay!.plan)] : [-look[0] * near!, -look[1] * near!], key = `${turn} ${at}`
      if (this.drawnLand?.site !== site || this.drawnLand.key !== key) this.drawnLand = { site, key, made: { thin: [], bold: [], ...profileAlong(site, at, right) } }
      return this.drawnLand.made
    }
    const sheet = this.sheet, whole = this.view !== 'section' && this.face !== 'nave', zs = site.outline.map(p => p[1]), at = sheet === 'elevation' ? (whole ? -Math.max(...site.outline.map(p => p[0])) - 0.3 : 0) : whole ? Math.max(...zs) + 0.3 : this.slice, key = `${sheet} ${at}`
    if (this.drawnLand?.site !== site || this.drawnLand.key !== key) this.drawnLand = { site, key, made: { thin: [], bold: [], done: [], found: [], ...(sheet === 'plan' ? contours(site, this.bay!.dims.H + 60) : profile(site, sheet === 'section', at)) } }
    return this.drawnLand.made
  }
  /** The sheet that the figure is drawn on, and how far forward it stands. */
  private get sheet(): FigureView {
    const c = this.cutter; if (c && c.view !== 'plan') { const t = angle(c.view === 'section' ? c.cut.turn : c.turn); return !square(t) ? 'other' : t % 180 < 1 || t % 180 > 179 ? 'section' : 'elevation' }
    if (this.view === 'section' || this.view === 'plan') return this.view
    return !this.square ? 'other' : this.face === 'front' ? 'section' : 'elevation'
  }
  /** Whether the figure that rules the church belongs on this sheet: on a plan, a cut across a bay, a cut along the nave, or a view from outside. */
  private get ruled() { const c = this.cutter; return c?.view !== 'section' || this.bayCut || (this.sheet === 'elevation' && Math.abs(metresAt(c.cut.x, this.bay!.plan)) < this.bay!.dims.a) }
  /** Whether the forces may be drawn here: they are worked out for a bay cut straight across. */
  private get bayCut() { const c = this.cutter; return !c || (c.view === 'section' && acrossBay(this.bay!.plan, c.cut)) }
  private get reach() { return this.bay!.scope !== 'bay' ? this.bay!.plan.west : (this.bays / 2) * this.bay!.dims.L }
  /** Where the church is cut across: the middle of a bay of the nave. */
  private get slice() { const l = this.bay!.plan; return this.bay!.scope !== 'bay' ? l.corner + (Math.min(l.nave - 1, 2) - 0.5) * l.g.L : this.bays % 2 ? 0 : l.g.L / 2 }
  private get front() { const s = this.bay!, c = this.cutter; if (c?.view === 'section') return metresAt(c.cut.z, s.plan); if (s.scope !== 'bay') return this.view === 'elevation' || this.view === 'wire' ? (this.sheet === 'elevation' ? 0 : s.box.max[2] + 0.05) : this.slice + 0.2; const L = s.dims.L; return this.view === 'section' ? 0.2 : this.sheet === 'elevation' ? 0 : (this.bays / 2) * L + 0.05 }

  /** The frame of creases is traced on another thread too. The last one stays until its successor is ready. */
  private rewire = latest((stone: Shape['stone']) => this.smith.run('wires', stone), edges => {
    this.materials.wire.opacity = this.scope !== 'bay' ? 0.06 : 0.16
    for (const c of [...this.wires.children]) { (c as THREE.LineSegments).geometry.dispose(); c.removeFromParent() }
    for (const [k, e] of Object.entries(edges)) for (const p of this.bay!.places[k] ?? []) {
      if (k === 'end') continue
      let g = this.traced.get(e)
      if (!g) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(e.pos, 3)); g.setAttribute('kind', new THREE.BufferAttribute(e.kind, 1)); this.traced.set(e, g) }
      const l = new THREE.LineSegments(g, this.materials.wire); l.rotation.y = p.turn; l.position.set(p.x, 0, p.z); this.wires.add(l)
    }
    this.invalidate(3)
  })
  private traced = new WeakMap<object, THREE.BufferGeometry>()

  // ---- Light -------------------------------------------------------------------------------------
  setTime(t: SkyTime) {
    this.time = t
    const dir = sunDirection(t), L = daylight(dir), G = this.materials.glass
    // By night the moon takes the sun's place, and its light too falls coloured through the glass.
    const moon = moonlight(dir), lunar = L.power <= 0.001; this.night = nightfall(dir)
    G.sun.value.copy(lunar ? MOON : dir); if (lunar) G.sunColor.value.copy(moon); else G.sunColor.value.copy(L.sun).multiplyScalar(9 * L.power); G.sky.value = L.level
    this.sun.visible = !lunar || moon.b > 0.001
    const old = this.scene.background as THREE.Texture | null, tex = skyTexture(dir)
    this.turf.sky = L.horizon.clone().multiplyScalar(L.level); this.scene.background = tex; this.materials.heaven.value = tex; this.heaven ??= new Heaven(tex); this.heaven.set(dir, tex)
    if (old) setTimeout(() => old.dispose(), 1000)
    electric?.hour(luxOfUnit(dir.y)); this.castSun(); this.relight(120); this.mood(); this.invalidate(4)
  }

  private heaven?: Heaven
  private night = 0
  /** 1 under the vaults, 0 under the sky. */
  private shade = 1
  private mood(at?: number) {
    const inside = this.view === 'walk'; this.shade = at ?? (inside ? this.shade : this.closeup ? 1 : 0)
    if (this.grid) this.grid.visible = inside
    const sky = this.materials.glass.sky.value, dim = 2.1 / Math.max(0.35, sky), bright = (0.62 / Math.max(0.4, sky)) * (1 + 1.9 * this.night)
    // Eyes grow used to the dark by steps of light, not of brightness.
    this.bloomed.value = 0.05 + 0.27 * this.shade; this.contrast.value = 1.26 - 0.14 * this.shade
    this.exposure.value = Math.exp(Math.log(bright) + (Math.log(dim) - Math.log(bright)) * this.shade)
    if (electric) { this.squint.value = electric.squint(this.shade); electric.relief.value = 1 / this.squint.value }
  }
  /** How far the eye has closed against the electric light. */
  private squint = uniform(1) as N

  private castSun() {
    if (!this.bay) return
    const { max } = this.bay.box, min = [...this.bay.box.min], site = this.bay.site; if (site) { min[1] = -site.drop().most - 1; for (const f of site.flights) min[1] = Math.min(min[1], f.treads[f.treads.length - 1].y - 1) }
    const c = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2), R = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 + 1, cam = this.sun.shadow.camera
    this.sun.target.position.copy(c); this.sun.position.copy(this.materials.glass.sun.value).multiplyScalar(R + 20).add(c)
    this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld()
    // The shadow is drawn no wider than the building looks from the sun, so that its edges stay sharp.
    const seen = new THREE.Matrix4().lookAt(this.sun.position, c, cam.up).invert(), v = new THREE.Vector3(), lo = [9e9, 9e9], hi = [-9e9, -9e9]
    for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) { v.set(x, y, z).sub(c).applyMatrix4(seen); lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y) }
    const half = Math.max(hi[0], -lo[0], hi[1], -lo[1]) + 0.5
    // Hills stand further off than the church, and low ground takes its shadow further on.
    const more = site ? 90 : 0; if (more) { this.sun.position.addScaledVector(this.materials.glass.sun.value, more); this.sun.updateMatrixWorld() }
    this.sun.shadow.bias = (-0.0004 * (R * 2 + 40)) / (R * 2 + 40 + 2 * more)
    cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 1; cam.far = R * 2 + 40 + 2 * more; cam.coordinateSystem = this.renderer.coordinateSystem; cam.updateProjectionMatrix()
    this.sun.shadow.updateMatrices(this.sun); this.stained = false
    this.sun.shadow.needsUpdate = true
  }

  /** Bounced light is gathered again once the hand rests. */
  private relight(wait: number) { this.bake = null; this.bakeWait = performance.now() + wait; this.lit = false }
  lit = false

  private gather() {
    if (this.view !== 'walk' || !this.bay || this.crash || this.lit || this.painting || (this.sun.visible && (!this.sun.shadow.map || this.sun.shadow.needsUpdate))) return
    if (!this.bake) {
      if (performance.now() < this.bakeWait) return
      const g = this.bay.dims, p = this.bay.plan, church = this.bay.scope !== 'bay', over = church ? p.dome : null, h = over ? over.crown : g.H, w = 2 * (church ? Math.max(p.south - 0.6, p.ring) : g.outer - 0.7), l = church ? p.west - 0.6 + p.far : this.bays * g.L, mid = church ? (p.west - 0.6 - p.far) / 2 : 0
      const nx = church ? Math.min(20, Math.round(w / 4.2)) : 6, ny = Math.min(church ? Math.max(8, Math.min(over ? 16 : 12, Math.round(h / (over ? 4.5 : 6)))) : 10, Math.round(h / 4)), nz = Math.min(church ? 36 : 16, Math.max(3, Math.round(l / (church ? 4.2 : 3.6))))
      const k = `${w.toFixed(2)}|${h.toFixed(2)}|${l.toFixed(2)}`
      if (!this.grid || this.grid.userData.k !== k) {
        this.grid?.removeFromParent(); this.grid?.dispose()
        this.grid = new LightProbeGrid(w, h, l, nx, ny, nz); this.grid.position.set(0, h / 2, mid); this.grid.userData.k = k
        this.grid.updateBoundingBox(); this.scene.add(this.grid)
      }
      this.grid.visible = true; this.bake = { pass: 0, at: 0 }
    }
    if (this.doubleStale) { if (this.askedDouble !== this.design) this.double(this.design); this.askedDouble = this.design; return }
    const res = this.grid!.resolution, total = res.x * res.y * res.z
    // Probes that no indoor stone will ever read are passed over.
    if (!this.useful || this.useful.length !== total) this.useful = this.census()
    while (this.bake.at > 0 && this.bake.at < total && !this.useful[this.bake.at]) this.bake.at++
    let step = 1; while (step < this.pace.probes && this.bake.at + step < total && this.useful[this.bake.at + step]) step++
    if (this.bake.at < total) {
    // The shadows of the carved building already lie ready, and serve its double as well.
    const shadow = this.sun.shadow; Object.defineProperty(shadow, 'needsUpdate', { get: () => false, set: () => {}, configurable: true })
    this.plain.visible = true; this.group.visible = false; this.materials.glass.gathering.value = 1; this.sky.intensity = 0; for (const t of this.tapers) t.intensity = 0; electric?.hush(true); const shown = this.bodies?.group.visible; if (this.bodies) this.bodies.group.visible = false
    try { this.grid!.bake(this.renderer, this.scene, { cubemapSize: 16, near: 0.1, far: 200, start: this.bake.at, count: step, pass: this.bake.pass }) }
    finally {
      this.plain.visible = false; this.group.visible = true; this.materials.glass.gathering.value = 0; electric?.hush(false); if (this.bodies) this.bodies.group.visible = !!shown
      Object.defineProperty(shadow, 'needsUpdate', { value: false, writable: true, configurable: true })
    }
    this.bake.at += step
    }
    if (this.bake.at >= total) { this.bake = { pass: this.bake.pass + 1, at: 0 }; if (this.bake.pass > 2) { this.bake = null; this.lit = true; if (this.tiles) this.tiles.stale = true } }
    this.onLight?.(this.lit ? 1 : (this.bake!.pass * total + this.bake!.at) / (3 * total))
    this.invalidate()
  }
  private useful: Uint8Array | null = null
  private census() {
    const g = this.grid!, r = g.resolution, out = new Uint8Array(r.x * r.y * r.z), v = new THREE.Vector3(), s = this.bay!, dx = (g.width / r.x) * 0.95, dz = (g.depth / r.z) * 0.95, dy = (g.height / r.y) * 0.95
    for (let y = 0, i = 0; y < r.y; y++) for (let z = 0; z < r.z; z++) for (let x = 0; x < r.x; x++, i++) {
      g.getProbePosition(x, y, z, v)
      out[i] = [0, dx, -dx].some(a => [0, dz, -dz].some(b => [0, -dy].some(c => indoors(s, v.x + a, Math.max(0.1, v.y + c), v.z + b)))) ? 1 : 0
    }
    return out
  }
  pace = new Pace()
  /** Pixels by which the middle of the free space lies left of the middle of the window. */
  aside = 50

  private askedDouble?: BayDesign
  private double = latest((d: BayDesign) => this.painter.run('double', d, this.scope, this.bays, this.organ), (made, d) => {
    if (d !== this.design) return
    this.floor = made.ground
    for (const c of [...this.plain.children]) { (c as THREE.Mesh).geometry.dispose(); c.removeFromParent() }
    // One mesh for each bay, so that a probe looking east need not draw the west.
    for (const p of made.stone) { const m = new THREE.Mesh(toGeometry(p), this.materials.plain); m.receiveShadow = true; this.plain.add(m) }
    for (const p of made.glass) { const g = toGeometry(p); g.setAttribute('pick', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); this.plain.add(new THREE.Mesh(g, this.materials.pane())) }
    this.doubleStale = false; this.invalidate()
  })

  // ---- Views -------------------------------------------------------------------------------------
  /** Drawn square on, without perspective. */
  private get square() { return isDrawing(this.view) || (this.view === 'wire' && this.face !== 'free') }
  private get aspect() { return this.cutter ? this.cutter.id : this.view === 'elevation' || this.view === 'wire' ? `${this.view} ${this.face}` : this.view }

  setView(v: View, face: Face = v === 'elevation' ? 'nave' : 'free') {
    const was = this.view; this.view = v; if (v !== 'walk') this.lead(null); this.face = face
    if (was === 'walk' && v !== 'walk') document.exitPointerLock?.()
    this.orbit.enabled = v === 'model' || (v === 'wire' && !this.square); this.drawOrbit.enabled = this.square
    this.persp.fov = v === 'walk' ? 68 : 42
    this.mood()
    if (this.bay) { this.dress(); this.lines(); this.paint(); this.aim(); this.castSun() }
    if (v === 'walk') { if (!this.settled) this.home(); this.persp.position.copy(this.pos); this.look(); if (this.doubleStale && this.design) { this.askedDouble = this.design; this.double(this.design) } if (!this.lit) this.relight(0) }
    else if (!this.framed.has(this.aspect) || was === 'walk' || this.square) this.home()
    this.resize(); this.invalidate(4)
  }

  // ---- Drawings cut anywhere ----------------------------------------------------------------------
  private cutting: Cutting | null = null
  /** The drawing in hand, where it belongs to this view. */
  private get cutter() { return this.cutting?.view === this.view && this.bay?.scope === 'church' ? this.cutting : null }
  /** Chooses the drawing, or moves the cut of the one that is shown. */
  setCutting(c: Cutting | null, white = false) {
    const was = this.cutter, turned = was?.view === 'section' ? was.cut : null; this.cutting = c; if (this.press) this.press.white.value = white ? 1 : 0
    if (!this.bay || !isDrawing(this.view)) return
    this.lines(); this.aim()
    const now = this.cutter; if (now?.id !== was?.id) this.home(); else if (now?.view === 'section' && turned) this.follow(turned, now.cut)
    this.invalidate(3)
  }
  /** Says where the sheet lies whenever it moves. */
  onSheet?: (s: Sheet | null) => void
  private lain = ''
  private tellSheet() {
    const s = this.sheetNow(), key = s ? `${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.k.toFixed(4)}` : ''
    if (key !== this.lain) { this.lain = key; this.onSheet?.(s) }
  }
  private right() { const c = this.cutter; return c && c.view !== 'plan' ? waysOf(c.view === 'section' ? c.cut.turn : c.turn) : waysOf(0) }
  private sheetNow(): Sheet | null {
    const c = this.cutter; if (!c) return null
    const { clientWidth: W, clientHeight: H } = this.host, k = (this.ortho.zoom * H) / (this.ortho.top * 2), p = this.ortho.position, { right: [rx, rz] } = this.right()
    return { k, x: W / 2 - (c.view === 'plan' ? p.x : p.x * rx + p.z * rz) * k, y: H / 2 + (c.view === 'plan' ? -p.z : p.y) * k }
  }
  /** Keeps the drawing where it is while its cut is moved or turned. */
  private follow(a: Cut, b: Cut) {
    const l = this.bay!.plan, t = this.drawOrbit.target, was = waysOf(a.turn).right, { look, right } = waysOf(b.turn), A = [metresAt(a.x, l), metresAt(a.z, l)], B = [metresAt(b.x, l), metresAt(b.z, l)]
    // Turning goes about the point that the line passes through, which stays where it is on the sheet.
    const u = t.x * was[0] + t.z * was[1] + (a.turn === b.turn ? 0 : B[0] * right[0] + B[1] * right[1] - A[0] * was[0] - A[1] * was[1]), f = B[0] * look[0] + B[1] * look[1]
    t.set(right[0] * u + look[0] * f, t.y, right[1] * u + look[1] * f); this.ortho.position.set(t.x - look[0] * EYE_OFF, t.y, t.z - look[1] * EYE_OFF); this.drawOrbit.update(); this.move()
  }
  /** Sets the drawing in the middle of the free space, as large as it goes. */
  private frameCut(c: Cutting) {
    const s = this.bay!, l = s.plan, { min, max } = s.box, { clientWidth: W, clientHeight: H } = this.host, wide = Math.max(240, W - (W < 900 ? 40 : 690)), high = Math.max(160, H - (c.view === 'plan' ? 310 : 260))
    const show = (t: THREE.Vector3, look: readonly [number, number, number], up: readonly [number, number, number], k: number) => {
      const o = this.ortho; o.up.set(...up); o.position.copy(t).addScaledVector(new THREE.Vector3(...look), -EYE_OFF); this.hold(t)
      o.zoom = (k * this.ortho.top * 2) / H; const r = new THREE.Vector3(...look).cross(o.up).multiplyScalar((W < 900 ? 0 : this.aside) / k); o.position.add(r); this.drawOrbit.target.add(r); o.updateProjectionMatrix(); this.drawOrbit.update()
    }
    if (c.view === 'plan') { const [x0, x1, z0, z1] = [min[0], max[0], min[2], max[2]], y = heightAt(c.y, l); return show(new THREE.Vector3((x0 + x1) / 2, Math.max(0, y), (z0 + z1) / 2), [0, -1, 0], [0, 0, -1], Math.min(wide / (x1 - x0), high / (z1 - z0))) }
    const turn = c.view === 'section' ? c.cut.turn : c.turn, { look, right } = waysOf(turn), x = c.view === 'section' ? metresAt(c.cut.x, l) : 0, z = c.view === 'section' ? metresAt(c.cut.z, l) : 0, ends = [min[0], max[0]].flatMap(a => [min[2], max[2]].map(b => a * right[0] + b * right[1]))
    const hit = (c.view === 'section' && met(l, x, z, turn)) || { from: Math.min(...ends), to: Math.max(...ends), top: max[1] }, low = Math.max(1, l.crypt ? 1 - l.crypt.floor : 0, s.site ? s.site.drop().most * 0.5 : 0)
    // The heights are written at the right of the drawing, and the plans are marked at its left.
    const k = Math.min((W < 900 ? wide : Math.max(240, wide - 95)) / (hit.to - hit.from + 4), high / (hit.top + low)), top = Math.min(max[1], Math.max(hit.top, high / k - low)), u = (hit.from + hit.to) / 2 + (W < 900 ? 0 : 36 / k), f = c.view === 'section' ? x * look[0] + z * look[1] : 0
    show(new THREE.Vector3(right[0] * u + look[0] * f, (top - low) / 2 + 8 / k, right[1] * u + look[1] * f), [look[0], 0, look[1]], [0, 1, 0], k)
  }
  /** Fits the drawing in hand to the window again. */
  refit() { if (this.cutter) { this.home(); this.invalidate(3) } }

  private press = flag('drawings') ? new Ink() : undefined
  private carver?: Hand
  private carried?: Shape
  private pointed = ''
  /** The cut stone is found on another thread: first it is given the stone, and then each plane in turn. */
  private carve = latest(async (a: { n: [number, number, number]; w: number; key: string }) => {
    const h = (this.carver ??= new Hand())
    if (this.carried !== this.bay) {
      const now = this.bay!, solids = [...this.sets].flatMap(([name, c]): Solid[] => { const g = c.stone?.geometry; return g && name !== 'end' ? [{ pos: g.attributes.position.array as Float32Array, idx: g.index!.array as Uint32Array, at: new Float32Array(c.at.flatMap(m => m.elements)) }] : [] })
      this.carried = now; await h.run('lay', solids)
    }
    return h.run('slice', a.n, a.w)
  }, (f, a) => { if (this.gone || a.key !== this.pointed) return; this.press!.fill(f); this.press!.sure.value = 1; this.invalidate(3) })
  /** Points the plane of the cut, and has the stone that it goes through filled. */
  private point(c: Cutting) {
    const M = this.materials, l = this.bay!.plan, I = this.press!, { min, max } = this.bay!.box; let n: [number, number, number], w: number, deep = 1e6
    if (c.view === 'plan') { const y = heightAt(c.y, l); n = [0, -1, 0]; w = -y; I.fade.value = y > l.g.wallTop ? 170 : y > l.g.spring ? 45 : 14; I.from.value = EYE_OFF + Math.max(0, y) - Math.min(y, max[1]) }
    else {
      const t = c.view === 'section' ? c.cut.turn : c.turn, { look } = waysOf(t); n = [look[0], 0, look[1]]
      if (c.view === 'section') { w = metresAt(c.cut.x, l) * look[0] + metresAt(c.cut.z, l) * look[1] + 0.001; deep = c.cut.deep ?? 1e6; I.fade.value = Math.min(deep * 1.4, 60); I.from.value = EYE_OFF }
      else { const near = Math.min(...[min[0], max[0]].flatMap(x => [min[2], max[2]].map(z => x * look[0] + z * look[1]))); w = -1e6; I.fade.value = 90; I.from.value = EYE_OFF + near }
    }
    M.cut.value.set(...n, w); M.slab.value.set(...n, c.view === 'section' ? w + deep : 1e6)
    const key = `${n} ${w}`; if (key === this.pointed && this.carried === this.bay) return
    this.pointed = key
    if (c.view === 'elevation') { I.fill(null); I.sure.value = 1 } else { I.sure.value = 0; this.carve({ n, w, key }) }
  }

  /** Points the cutting plane for the drawings. */
  private aim() {
    const g = this.bay!.dims, M = this.materials
    if (this.cutter) return this.point(this.cutter)
    if (this.press) this.press.sure.value = 0; this.pointed = ''
    M.slab.value.set(0, 0, 1, 1e6)
    if (this.view === 'section') { const z = this.slice; M.cut.value.set(0, 0, -1, -z - 0.001); if (this.bay!.scope === 'bay') M.slab.value.set(0, 0, -1, -z + g.L * 0.75) }
    else if (this.view === 'elevation' && this.face === 'nave') { M.cut.value.set(1, 0, 0, 0.001) }
    else if (this.view === 'plan') M.cut.value.set(0, -1, 0, -Math.min(4.2, g.capital * 0.6))
    else M.cut.value.set(0, 0, 1, -1e6)
  }

  /** Set while the model is looked at from inside, where the day does not reach. */
  private closeup = false
  private taper() {
    const e = this.persp.position, near = nearLamps(this.bay, e)
    this.tapers.forEach((t, i) => { const l = near[i], k = l ? Math.min(1, Math.max(0, (16 - Math.hypot(l.x - e.x, l.y - e.y, l.z - e.z)) / 7)) : 0; t.intensity = k * (l?.power ?? 0) * 26; if (l) t.position.set(l.x, l.y, l.z) })
  }
  /** Brings the eye to a statue. */
  visit(id: string) {
    const s = this.saints.standing.find(s => s.id === id); if (!s || isDrawing(this.view) || this.view === 'wire') return
    const n = s.niche, far = Math.max(n.height * (this.view === 'walk' ? 1.5 : 2.6), n.role === 'great' ? 3.6 : 0), x = n.x + Math.cos(n.turn) * far, z = n.z - Math.sin(n.turn) * far, y = n.y + n.height * 0.55
    if (this.view === 'model') { this.orbit.target.set(n.x, y, n.z); this.persp.position.set(x, y + n.height * 0.15, z); this.orbit.update(); this.closeup = indoors(this.bay!, x, y, z); this.mood() }
    else if (y > 4) return void this.setView('model')
    else { this.land(x, z); this.persp.position.copy(this.pos); this.yaw = Math.atan2(-(n.x - x), -(n.z - z)); this.pitch = Math.atan2(y - this.pos.y, far); this.look(); this.move() }
    this.invalidate(4)
  }

  /** Another church altogether is on its way: once it is built, it is looked at from its own best place. */
  anew() { this.framedH = 0 }
  /** How large the building is, corner to corner. */
  private extent() { const { min, max } = this.bay!.box; return Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) }
  home() {
    if (!this.bay) return
    const g = this.bay.dims, c = this.ortho, church = this.bay.scope !== 'bay', { min, max } = this.bay.box, p = this.bay.plan
    this.framed.add(this.aspect); this.framedH = this.extent()
    if (this.view === 'walk') {
      this.settled = true
      this.foot = 0; this.dark = false
      if (church) { const z = p.west + p.front + 40; this.foot = floorAt(this.bay, 0, z); this.pos.set(0, this.foot + EYE, z); this.yaw = 0; this.pitch = 0.42 } else { this.pos.set(0, EYE, (this.bays * g.L) / 2 - 2.2); this.yaw = 0; this.pitch = 0.2 }
      this.persp.position.copy(this.pos); this.look(); this.mood(church ? 0 : 1); return
    }
    const roof = g.wallTop + g.roofRise, w = church ? max[0] : g.outer + g.bd, long = (max[2] - min[2]) / 2, mid = (max[2] + min[2]) / 2
    if (!this.square) {
      const h = roof
      if (church) { const tall = Math.max(0, max[1] / (2 * long) - 0.62), R = Math.hypot(long, w, max[1] / 2) * (1 + tall * 0.3), to = new THREE.Vector3(0.78, 0.36, 1).normalize().multiplyScalar(R / Math.sin(THREE.MathUtils.degToRad(this.persp.fov / 2)) * 0.8); this.room = [Math.max(420, to.length() * 1.5), Math.max(900, to.length() * 3)]; this.roam(); this.orbit.target.set(0, max[1] * (0.34 + Math.min(0.12, tall * 0.2)), mid); this.persp.position.copy(this.orbit.target).add(to) }
      else { this.orbit.target.set(0, h * 0.46, 0); this.persp.position.set(w * 1.3 + this.bays * 1.5, h * 0.62, (this.bays * g.L) / 2 + h * 1.55) }
      this.orbit.update(); return
    }
    if (this.cutter) return this.frameCut(this.cutter)
    const h = church && this.view !== 'section' && this.face !== 'nave' ? max[1] : roof, half = this.view === 'plan' ? (church ? long : g.L * 0.75) : h / 2, wide = this.sheet === 'elevation' ? long : this.view === 'section' && church ? g.outer + g.bd + 4 : w
    const low = church && this.bay.site && this.view !== 'plan' ? this.bay.site.drop().most * 0.5 : 0
    const t = new THREE.Vector3(0, this.view === 'plan' ? 0 : h / 2 - low, church && (this.view === 'plan' || this.sheet === 'elevation') ? mid : 0)
    c.up.set(0, this.view === 'plan' ? 0 : 1, this.view === 'plan' ? -1 : 0)
    c.position.copy(t).add(this.sheet === 'section' ? new THREE.Vector3(0, 0, 260) : this.sheet === 'elevation' ? new THREE.Vector3(-260, 0, 0) : new THREE.Vector3(0, 260, 0))
    this.hold(t)
    const { clientWidth: W, clientHeight: H } = this.host
    // Leave room for the panels at either side.
    const free = Math.max(0.35, 1 - 640 / W)
    c.zoom = Math.min((this.view === 'elevation' || this.view === 'wire' ? H - 240 : H * 0.8) / ((half + low) * 2), (W * free) / (wide * 2)) * ((this.ortho.top * 2) / H)
    const aside = (this.aside * ((this.ortho.top * 2) / c.zoom)) / H, right = this.sheet === 'elevation' ? new THREE.Vector3(0, 0, aside) : new THREE.Vector3(aside, 0, 0)
    c.position.add(right); this.drawOrbit.target.add(right)
    c.updateProjectionMatrix(); this.drawOrbit.update()
  }

  /** Gives the drawing to the hand again, to be slid and drawn nearer about a new middle. */
  private hold(t: THREE.Vector3) {
    this.drawOrbit.dispose()
    this.drawOrbit = Object.assign(new OrbitControls(this.ortho, this.renderer.domElement), { enableRotate: false, screenSpacePanning: true })
    this.drawOrbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    this.drawOrbit.addEventListener('change', () => this.move())
    this.drawOrbit.target.copy(t)
  }

  /** Waits until the cut stone is filled and everyone has been told where the sheet lies now. */
  async laid() {
    const frame = () => new Promise(requestAnimationFrame), since = performance.now()
    while (this.cutter && this.press!.sure.value < 1) { if (this.gone || performance.now() - since > 30000) throw new Error('The cut was not finished.'); await frame() }
    this.tellSheet(); await frame(); await frame()
  }
  /** Draws a part of the window again at another size, for a picture to keep. */
  large(x: number, y: number, w: number, h: number, scale: number): Promise<Blob> {
    const r = this.renderer, c = r.domElement, was = r.getPixelRatio(), I = this.press, wide = scale * 0.6
    try {
      if (I) I.weight.value = wide; broaden(wide)
      r.setPixelRatio(1); r.setSize(Math.round(w * scale), Math.round(h * scale), false); this.ortho.setViewOffset(this.host.clientWidth, this.host.clientHeight, x, y, w, h); this.draw()
      // The canvas is read as it stands now, before it is given back its own size.
      return new Promise((yes, no) => c.toBlob(b => (b ? yes(b) : no(new Error('The drawing could not be read.'))), 'image/png'))
    } finally { if (I) I.weight.value = 1; broaden(1 / wide); this.ortho.clearViewOffset(); r.setPixelRatio(was); this.resize() }
  }
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(w, h)
    this.persp.aspect = w / h
    if (this.view === 'walk' || w < 900) this.persp.clearViewOffset(); else this.persp.setViewOffset(w, h, this.aside, 0, w, h)
    this.persp.updateProjectionMatrix()
    Object.assign(this.ortho, { left: (-20 * w) / h, right: (20 * w) / h, top: 20, bottom: -20 }); this.ortho.updateProjectionMatrix()
    this.invalidate(3)
  }

  get exposureNow(): number { return this.exposure.value * this.squint.value }
  /** Every electric light that burns now, for the still renderer, with its share of full light. */
  burning() { const x = this.lighting; return x && this.rig ? this.rig.lamps.map(l => ({ l, v: levelOf(x, l.group) * l.level })).filter(q => q.v > 0) : [] }
  /** The electric fittings themselves, for the still renderer. */
  litFittings() { return this.lighting && this.bodies?.group.visible ? this.bodies.still() : [] }
  /** Whether the eye is in the church, walking or looking close. */
  get inChurch() { return this.view === 'walk' || this.closeup }
  get currentDesign() { return this.design }
  /** Every piece on its own, for the still renderer. */
  stones(): { matrix: THREE.Matrix4; piece: Piece; pick: number }[] {
    const hung = this.scope === 'church' ? this.belfry : null, stood = withStage(this.design, hung), b = build(stood, this.scope, this.bays, false, !!hung)
    if (hung) b.groups.belfry = { pieces: piecesAtRest(buildBelfry(hung, belfryTowers(stood))), at: [{ x: 0, z: 0, turn: 0, id: 'belfry' }] }
    if (this.bay?.site) b.groups.podium = { pieces: podium(this.bay.site).build(), at: [{ x: 0, z: 0, turn: 0, id: 'podium' }] }
    if (this.organ && this.scope === 'church') b.groups.organ = { pieces: organPieces(buildOrgan(this.organ, layoutOrgan(this.organ, this.design))), at: [{ x: 0, z: 0, turn: 0, id: 'organ' }] }
    return Object.entries(b.groups).filter(([k]) => k !== 'end' || this.view === 'walk').flatMap(([, { pieces, at }]) => at.flatMap((p, pick) => { const matrix = placeMatrix(p); return pieces.map(piece => ({ matrix, piece, pick: p.pane ?? pick })) }))
  }

  layer(pane: string, turn: number) { const s = this.bay!.sheets[pane]; return s.base + (turn % s.count) }
  get camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera { return this.square ? this.ortho : this.persp }

  // ---- Walking -----------------------------------------------------------------------------------
  private listen(el: HTMLCanvasElement) {
    let down: { x: number; y: number; moved: boolean } | null = null
    el.addEventListener('pointerdown', e => { el.focus({ preventScroll: true }); down = { x: e.clientX, y: e.clientY, moved: false } })
    el.addEventListener('pointermove', e => {
      const locked = document.pointerLockElement === el
      if (this.view === 'walk' && (locked || down)) { this.yaw -= e.movementX * 0.0022; this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.45, 1.5); this.look() }
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true
    })
    el.addEventListener('pointerup', e => { if (down && !down.moved && e.button === 0) { if (this.view === 'walk') void el.requestPointerLock?.(); else this.pick(e) } down = null })
    document.addEventListener('pointerlockchange', () => this.onLock?.(document.pointerLockElement === el))
    addEventListener('keydown', e => { if (this.view === 'walk' && e.code === 'KeyE' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) this.turnPage(); if (this.view === 'walk' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && /^(Key[WASD]|Arrow|Shift)/.test(e.code)) { this.keys.add(e.code); if (e.code.startsWith('Arrow') && document.activeElement === el) e.preventDefault() } })
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear())
  }
  private look() { this.persp.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.persp.updateMatrixWorld(); this.move() }

  private led: { kind: Led; list: Station[]; t: number; at: number } | null = null
  /** How high the walker's feet are, and whether they stand where no daylight comes. */
  private foot = 0; private dark = false
  private ascent?: Ascent | null
  private course: Walk | null = null
  private land(x: number, z: number) { this.foot = floorAt(this.bay!, x, z); this.dark = false; this.sounding(); this.pos.set(x, this.foot + EYE, z) }
  /** Finds the walker's footing again after the building has changed about them. */
  private footing() {
    const p = this.pos, s = this.bay!; if (!this.dark && (s.site?.outside(p.x, p.z) || (this.foot < 0 && !this.below))) { this.foot = floorAt(s, p.x, p.z); p.y = this.foot + EYE; this.persp.position.copy(p); return }
    if (this.foot < 0.5 && this.foot > -0.5) return
    const q = s.upper && reach(s.upper.ways, { x: p.x, y: this.foot, z: p.z }, p.x, p.z)
    if (q && q.off < 0.6) { this.foot = q.y; this.dark = q.way.dark; p.set(q.x, q.y + EYE, q.z); return }
    if (Math.abs(this.foot - floorAt(s, p.x, p.z)) > 0.5) this.settled = false
  }
  /** The places above that this church has, from the lowest to the highest. */
  heights() { const u = this.bay?.upper; return u?.climb ? { stops: u.climb.stops.map(s => s.id), steps: u.steps } : null }
  /** Whether there is a labyrinth in the floor that leads to its middle. */
  labyrinth() { return !!this.bay && this.bay.scope === 'church' && !!this.design && !!walkOf(this.design, this.bay.plan) }
  /** Looks down on the labyrinth from under the vault. */
  seekLabyrinth() {
    const s = this.bay; if (!s || s.scope !== 'church' || !this.design || this.view !== 'model') return
    const q = labyrinthAt(this.design, s.plan); if (!q.r) return
    this.orbit.target.set(0, 0, q.z); this.persp.position.set(0, Math.min(s.plan.g.H * 0.8, q.r * 2.5), q.z + q.r * 0.9); this.orbit.update(); this.closeup = indoors(s, this.persp.position.x, this.persp.position.y, this.persp.position.z); this.mood(); this.invalidate(4)
  }
  /** Puts the walker down at one of the stops of the climb, free to walk on. */
  climbTo(stop: number) {
    const c = this.bay?.upper?.climb, s = c?.stops[stop]; if (!s) return; this.lead(null)
    const [x, y, z] = c!.points[s.at]; this.foot = y; this.dark = this.gloomy(this.bay!.upper!.ways, x, y, z); this.pos.set(x, y + EYE, z); this.vel.set(0, 0, 0); this.yaw = s.yaw; this.pitch = s.pitch
    this.persp.position.copy(this.pos); this.look(); this.invalidate(4)
  }
  /** Puts the walker down in the crypt, free to walk on. */
  descend() {
    const c = this.bay?.plan.crypt; if (!c || this.bay!.scope !== 'church') return; this.lead(null)
    this.settled = true; this.foot = c.floor; this.dark = true; this.pos.set(c.enter[0], c.floor + EYE, c.enter[1]); this.vel.set(0, 0, 0); this.yaw = 0; this.pitch = 0; this.persp.position.copy(this.pos); this.look(); this.sounding(); this.invalidate(4)
  }
  /** Puts the walker at a place on the floor, facing the altar, with the eyes of someone who sits or who stands. */
  sitAt(x: number, z: number, sitting: boolean) {
    const s = this.bay; if (!s || s.scope !== 'church') return; this.lead(null)
    this.settled = true; this.dark = false; this.foot = floorAt(s, x, z); this.pos.set(x, this.foot + (sitting ? 1.2 : EYE), z); this.vel.set(0, 0, 0); this.yaw = Math.atan2(x, z - altarOf(s.plan, this.design)); this.pitch = 0.1; this.persp.position.copy(this.pos); this.look(); this.sounding(); this.invalidate(4)
  }
  private deep = false
  /** In a crypt, and not merely on low ground. */
  private get below() { return this.foot < -1 && !this.bay?.site?.outside(this.pos.x, this.pos.z) }
  /** A crypt answers with an echo of its own. */
  private sounding() { const deep = this.below; if (deep === this.deep) return; this.deep = deep; const room = this.space(); if (room) this.onSpace?.(room) }
  private gloomy(ways: Stretch[], x: number, y: number, z: number) { const q = reach(ways, { x, y, z }, x, z); return !!q && q.off < 0.3 && q.way.dark }
  private stops = (kind: Led, s: Shape) => (kind === 'way' ? way(s) : tale(s, { pictures: this.design?.pictures, mosaic: this.tiles ? this.wanted : [] }))
  /** Takes the walker by the hand, into the church or through its story, or lets them go. */
  lead(on: Led | null) {
    if (on === (this.led?.kind ?? null) || !this.bay || this.bay.scope !== 'church') return
    if (on === 'climb' && !(this.ascent ??= ascentOf(this.bay))) return
    if (on === 'maze') {
      this.course = walkOf(this.design!, this.bay.plan); if (!this.course) return
      const p = paceAt(this.course, 0); this.settled = true; this.dark = false; this.foot = floorAt(this.bay, p.x, p.z); this.pos.set(p.x, this.foot + EYE, p.z); this.yaw = p.yaw; this.pitch = p.pitch; this.persp.position.copy(this.pos); this.look(); this.sounding()
    }
    this.led = on ? { kind: on, list: on === 'climb' || on === 'maze' ? [] : this.stops(on, this.bay), t: 0, at: -1 } : null; if (on) { document.exitPointerLock?.(); this.vel.set(0, 0, 0) } else this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))
    this.onLed?.(on); this.onRead?.(null); this.zoom(50); this.invalidate()
  }
  private walked = 0
  private tread(d: number) { this.walked += d; if (this.walked > 0.74) { this.walked = 0; this.onStep?.() } }
  stand() { return { x: this.pos.x, z: this.pos.z, inside: this.shade, yaw: this.yaw } }
  /** The air within, for its echo. */
  space() {
    if (!this.bay) return null
    const l = this.bay.plan, g = l.g, church = this.bay.scope !== 'bay', long = church ? l.west + l.east : this.bays * g.L
    const { volume, surface } = airOf(l, church ? undefined : long), west = church ? l.west : long / 2, east = church ? l.east : long / 2
    const room = { volume, surface, length: long, height: g.H, spots: { chant: { x: 0, y: 1.6, z: church ? -(l.corner + l.east) / 2 : -long * 0.27 }, organ: church && this.organ ? layoutOrgan(this.organ, this.design, l).spot : { x: -g.a, y: g.triTop, z: Math.min(west, l.corner + g.L * 1.5) }, bells: { x: -l.towerMid, y: g.wallTop + 8, z: west + 1 } }, east }
    const c = church ? l.crypt : null; if (!c || !this.below) return room
    // Below ground: a low, long room, broken up by its columns.
    const tall = c.crown - c.floor - 0.4, deep = c.ring ? 2 * (c.west + l.east) + (Math.PI * (c.ring.ri + c.ring.ro)) / 2 : c.west - c.east, floor = deep * c.half * 2 * 0.92
    return { ...room, volume: floor * tall, surface: floor * 2.4 + 2 * (deep + 2 * c.half) * tall + c.columns.length * 4, length: deep, height: tall }
  }
  private zoom(fov: number) { if (Math.abs(this.persp.fov - fov) > 0.01) { this.persp.fov = fov; this.persp.updateProjectionMatrix() } }
  /** Skips to the next or the last stop. */
  skip(by: number) {
    const w = this.led; if (!w) return
    if (w.kind === 'climb') { w.t = arrives(this.ascent!, Math.max(0, Math.min(this.ascent!.legs.length - 1, w.at + by))); return this.invalidate() }
    if (w.kind === 'maze') { const r = this.course!.reads; w.t = r[Math.max(0, Math.min(r.length - 1, w.at + by))].at; return this.invalidate() }
    const to = Math.max(0, Math.min(w.list.length - 1, w.at + by)); let t = 0
    for (; follow(w.list, t).station < to; t += 0.2); w.t = t; this.invalidate()
  }
  private seen: { layer: number; pair: number } | null = null
  /** Tells what the window says that the walker has stopped to look at. */
  private regard() {
    const s = this.bay!, p = this.pos, look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.persp.quaternion), v = new THREE.Vector3(), mid = s.windows.aisle ? (s.windows.aisle.sill + s.windows.aisle.spring) / 2 : 5
    let best = 0.9, found: (typeof s.story)[number] | null = null
    if (this.shade > 0.5 && this.foot < 1.5) for (const w of s.story) { v.set(w.x - p.x, mid - p.y, w.z - p.z); const d = v.length(), dot = v.divideScalar(d).dot(look); if (d < 14 && dot > best) { best = dot; found = w } }
    if ((found?.layer ?? -1) === (this.seen?.layer ?? -1)) return
    this.seen = found ? { layer: found.layer, pair: 0 } : null; this.recite()
  }
  private recite() {
    const w = this.seen && this.bay!.story.find(w => w.layer === this.seen!.layer); if (!w?.pairs.length) return this.onRead?.(null)
    this.onRead?.(telling(w.pairs[this.seen!.pair % w.pairs.length], w.side), w.pairs.length)
  }
  /** The next scene in the window being looked at. */
  private turnPage() { if (this.seen && !this.led) { this.seen.pair++; this.recite() } }

  private march(dt: number) {
    const w = this.led!
    if (w.kind === 'climb') {
      const a = this.ascent!, p = ascend(a, (w.t += dt)), far = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), jump = far > 1.5 || Math.abs(p.y - this.foot) > 1
      if (!jump) this.tread(far); this.foot = p.y; this.dark = this.gloomy(this.bay!.upper!.ways, p.x, p.y, p.z)
      this.pos.set(p.x, jump ? p.y + EYE : this.pos.y + (p.y + EYE - this.pos.y) * (1 - Math.exp(-dt * 10)), p.z); this.yaw = p.yaw; this.pitch = p.pitch; this.persp.position.copy(this.pos); this.look()
      if (p.stop !== w.at) { w.at = p.stop; this.onRead?.(a.reads[p.stop] ?? null) }
      if (p.done) this.lead(null)
      return
    }
    if (w.kind === 'maze') {
      // Past the end of the way, what is counted is seconds in the middle.
      const a = this.course!, there = w.t >= a.long; w.t = there ? w.t + dt : Math.min(a.long, w.t + dt * PACE * (this.keys.size ? HURRY : 1))
      const p = paceAt(a, Math.min(w.t, a.long)), by = 1 - Math.exp(-dt * (there ? 1.2 : 4)), far = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (far < 1.5) this.tread(far)
      this.foot = floorAt(this.bay!, p.x, p.z); this.pos.set(p.x, this.foot + EYE, p.z); this.yaw += Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)) * by; this.pitch += (p.pitch - this.pitch) * by; this.persp.position.copy(this.pos); this.look()
      if (p.read !== w.at) { w.at = p.read; this.onRead?.(a.reads[p.read].read) }
      if (w.t > a.long + STAY) this.lead(null)
      return
    }
    const p = follow(w.list, (w.t += dt)); this.foot = floorAt(this.bay!, p.x, p.z); this.dark = false
    this.tread(Math.hypot(p.x - this.pos.x, p.z - this.pos.z))
    const up = floorAt(this.bay!, p.x, p.z) + EYE; this.pos.set(p.x, this.pos.y + (up - this.pos.y) * (1 - Math.exp(-dt * 10)), p.z); this.yaw = p.yaw; this.pitch = p.pitch; this.zoom(p.fov)
    this.persp.position.copy(this.pos); this.look()
    if (p.station !== w.at) { w.at = p.station; this.onRead?.(w.list[p.station].read ?? null) }
    if (p.done) this.lead(null)
  }

  private stride(dt: number) {
    if (this.led) { if (!this.keys.size || (this.led.kind === 'maze' && [...this.keys].every(k => k.startsWith('Shift')))) return this.march(dt); this.lead(null) }
    const k = this.keys, on = (...c: string[]) => (c.some(x => k.has(x)) ? 1 : 0)
    const f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), r = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), speed = on('ShiftLeft', 'ShiftRight') ? 5.2 : 2.1
    const want = new THREE.Vector3(r, 0, -f); if (want.lengthSq()) want.normalize().multiplyScalar(speed).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw)
    this.vel.lerp(want, 1 - Math.exp(-dt * 9))
    if (this.vel.lengthSq() < 1e-4) return
    const s = this.bay!, p = this.pos, x0 = p.x, z0 = p.z
    if (this.floor) this.floor.open = !!s.site
    if (this.floor && s.upper && s.scope === 'church') {
      const q = tread(s, this.floor, { x: p.x, y: this.foot, z: p.z }, this.vel.x * dt, this.vel.z * dt)
      // The eyes go round with the stair, so that walking on is enough to climb it.
      p.x = q.x; p.z = q.z; this.foot = q.y; this.dark = q.dark; this.sounding(); if (q.turn) { this.yaw += q.turn; this.look() }
      p.y += (q.y + EYE - p.y) * (1 - Math.exp(-dt * 10)); this.tread(Math.hypot(p.x - x0, p.z - z0)); this.persp.position.copy(p); return this.move()
    }
    if (this.floor) { const q = step(this.floor, p, this.vel.x * dt, this.vel.z * dt, 0.3, true, s.site); p.x = q.x; p.z = q.z } else p.addScaledVector(this.vel, dt)
    this.foot = floorAt(s, p.x, p.z); const up = this.foot + EYE; p.y += (up - p.y) * (1 - Math.exp(-dt * 10))
    this.tread(Math.hypot(p.x - x0, p.z - z0)); this.persp.position.copy(p); this.move()
  }

  // ---- The figure in the hand --------------------------------------------------------------------
  private held: { guide: Guide; side: number; slip: number; last: string } | null = null
  private under?: string

  /** Where the pointer meets the sheet that the figure is drawn on. */
  private touch(x: number, y: number): THREE.Vector3 | null {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(), g = this.bay!.dims
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera)
    const n = this.sheet === 'plan' ? new THREE.Vector3(0, 1, 0) : this.sheet === 'elevation' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)
    // Seen almost edge on, a small movement of the hand would throw the line a long way.
    if (Math.abs(ray.ray.direction.dot(n)) < 0.2) return null
    return ray.ray.intersectPlane(new THREE.Plane(n, -(this.sheet === 'plan' ? g.H + 60 : this.sheet === 'elevation' ? 0 : this.front)), new THREE.Vector3())
  }

  private guideAt(e: PointerEvent): Guide | null {
    if (!this.bay || !this.showGeometry || this.view === 'walk' || this.crash || this.suspended || !this.ruled || !this.touch(e.clientX, e.clientY)) return null
    const r = this.renderer.domElement.getBoundingClientRect(), cam = this.camera, v = new THREE.Vector3()
    const px = (p: [number, number, number]) => {
      v.set(...p).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.05) return null
      v.applyMatrix4(cam.projectionMatrix); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]
    }
    let best: Guide | null = null, least = e.pointerType === 'touch' ? 18 : 8
    const list = guides(this.design, this.bay.dims, this.sheet, this.front, (this.bays / 2) * this.bay.dims.L)
    for (const l of list) if (this.sheet !== 'other' || !l.faint) for (const [k, set] of [l.segments, l.sloping ?? []].entries()) for (const [p, q] of set) {
      const a = px(p), b = px(q); if (!a || !b) continue
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((e.clientX - a[0]) * dx + (e.clientY - a[1]) * dy) / (dx * dx + dy * dy || 1)))
      const d = Math.hypot(a[0] + dx * t - e.clientX, a[1] + dy * t - e.clientY) + k * 3
      if (d < least) { least = d; best = l }
    }
    return best
  }

  private tell(e: PointerEvent, guide: Guide | null, at = guide?.at ?? 0, label?: string) {
    if (!guide) return this.onGuide?.(null)
    const size = guide.size(at), snap = label ?? guide.snaps.find(s => Math.abs(s.at - at) < 0.003)?.label
    this.onGuide?.({ x: e.clientX, y: e.clientY, name: guide.name, ratio: snap ?? guide.say(at), size: `${(size / PIED).toFixed(1)} pieds, ${size.toFixed(2)} m`, snapped: !!snap, held: !!this.held })
  }

  /** The compass: press for the middle and draw outwards. It settles on the lines of the building and on what was drawn before. */
  onDrawn?: (d: Drawn) => void
  private tool: Kind | null = null
  private draft: Drawn | null = null
  setTool(k: Kind | null) { this.tool = k; this.draft = null; this.renderer.domElement.style.cursor = k ? 'crosshair' : ''; this.lines(); this.invalidate() }
  private compass(el: HTMLCanvasElement) {
    let from: [number, number] | null = null
    const at = (e: PointerEvent): [number, number] | null => { const p = this.touch(e.clientX, e.clientY); return p && (this.sheet === 'plan' ? [p.x, p.z] : this.sheet === 'elevation' ? [p.z, p.y] : [p.x, p.y]) }
    const move = (e: PointerEvent) => {
      const to = at(e), q = this.touch(e.clientX + 1, e.clientY), p = this.touch(e.clientX, e.clientY); if (!from || !to || !p || !q || !this.tool) return
      const s = this.sheet as Paper, g = this.bay!.dims, list = guides({ ...this.design, drawn: '' }, g, this.sheet, 0), on = (a: string) => list.filter(l => l.axis === a).map(l => l.at), both = (l: number[]) => [0, ...l, ...l.map(v => -v)]
      const xs = s === 'elevation' ? [0, g.L / 2, -g.L / 2] : both([g.a, g.outer]), ys = s === 'plan' ? both(on('z')) : [0, ...on('y')]
      const d = settle(this.tool, s, from, to, xs, ys, readDrawn(this.design.drawn), e.altKey ? 0 : p.distanceTo(q) * 9); if (d.r < p.distanceTo(q) * 4) return
      this.draft = d; const whole = d.k === 'square' ? d.r * 2 : d.r
      this.onGuide?.({ x: e.clientX, y: e.clientY, name: d.k === 'square' ? 'Side of the square' : d.k === 'circle' ? 'Radius' : 'Radius around the triangle', ratio: `${(whole / g.N).toFixed(2)} of the nave`, size: `${(whole / PIED).toFixed(1)} pieds, ${whole.toFixed(2)} m`, snapped: Math.abs(d.r - (d.k === 'square' ? Math.max(Math.abs(to[0] - d.x), Math.abs(to[1] - d.y)) : Math.hypot(to[0] - d.x, to[1] - d.y))) > 1e-6, held: true })
      this.lines(); this.invalidate()
    }
    const done = (keep: boolean) => { const d = this.draft; from = null; this.draft = null; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', key, true); this.onGuide?.(null); this.lines(); this.invalidate(); if (keep && d) this.onDrawn?.(d) }
    const up = () => done(true), key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); done(false) } }
    this.host.addEventListener('pointerdown', e => {
      if (!this.tool || e.target !== el || e.button !== 0 || !isDrawing(this.view) || !this.ruled || this.crash || from) return
      from = at(e); if (!from) return
      e.stopImmediatePropagation(); e.preventDefault(); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', key, true)
    }, true)
  }

  /** Lines of the figure are taken hold of before the view can be turned. */
  private grasp(el: HTMLCanvasElement) {
    let start: BayDesign | null = null
    const hover = (g: Guide | null) => {
      if (this.under !== g?.id) { this.under = g?.id; this.lines(); this.invalidate() }
      el.style.cursor = g ? (g.axis === 'x' ? 'ew-resize' : 'ns-resize') : ''
    }
    const move = (e: PointerEvent) => {
      const h = this.held!, p = this.touch(e.clientX, e.clientY), q = this.touch(e.clientX + 1, e.clientY + 1)
      if (!p || !q) return
      const ax = h.guide.axis; let at = p[ax] * h.side + h.slip
      const near = e.altKey ? undefined : h.guide.snaps.map(s => ({ s, d: Math.abs(s.at - at) })).sort((a, b) => a.d - b.d)[0], snap = near && near.d < Math.abs(q[ax] - p[ax]) * 6 ? near.s : undefined
      if (snap) at = snap.at
      const patch = h.guide.move(at, !!snap), key = JSON.stringify(patch)
      // The label reads what the building really took, which stops at the limits of what can be built.
      const next = { ...start!, ...patch }, real = guides(next, derive(next), this.sheet, 0).find(l => l.id === h.guide.id)
      this.tell(e, h.guide, real?.at ?? at, real && Math.abs(real.at - at) < 0.02 ? snap?.label : undefined)
      if (key !== h.last) { h.last = key; this.onShape?.(patch, false) }
    }
    const drop = (keep: boolean) => {
      if (!this.held) return
      const moved = !!this.held.last; this.held = null
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', key, true)
      if (moved) this.onShape?.(keep ? {} : start!, true)
      hover(null); this.onGuide?.(null); this.lines(); this.invalidate()
    }
    const up = () => drop(true), cancel = () => drop(false), key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); drop(false) } }
    el.addEventListener('pointermove', e => { if (this.held || e.buttons || this.tool || this.inHand) return; const g = this.guideAt(e); hover(g); this.tell(e, g) })
    el.addEventListener('pointerleave', () => { if (!this.held) { hover(null); this.onGuide?.(null) } })
    this.host.addEventListener('pointerdown', e => {
      if (e.target !== el || e.button !== 0 || this.held) return
      const guide = this.guideAt(e), p = guide && this.touch(e.clientX, e.clientY); if (!guide || !p) return
      e.stopPropagation(); e.preventDefault(); start = this.design
      const side = guide.axis === 'y' || p[guide.axis] >= 0 ? 1 : -1
      this.held = { guide, side, slip: guide.at - p[guide.axis] * side, last: '' }
      hover(guide); this.tell(e, guide); this.lines(); this.invalidate()
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', key, true)
    }, true)
  }

  private pick(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(), cut = this.materials.cut.value as THREE.Vector4, slab = this.materials.slab.value as THREE.Vector4
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera)
    const side = (v: THREE.Vector4, p: THREE.Vector3) => v.x * p.x + v.y * p.y + v.z * p.z
    if (this.crash) return
    if (this.rigging && !this.rigging.aim && this.view === 'model') { const id = this.lampAt(e); if (id) return this.onLamp?.(id) }
    const saint = this.saints.group.visible ? ray.intersectObjects(this.saints.meshes, false)[0] : undefined
    const drawing = isDrawing(this.view), meshes = [...this.sets].flatMap(([name, c]) => (name === 'end' ? [] : [c.stone, c.glass].filter(m => !!m)))
    const was = meshes.map(m => m.visible); meshes.forEach(m => { m.visible = true; m.boundingSphere = null })
    const hit = ray.intersectObjects(meshes, false).find(h => !drawing || (side(cut, h.point) > cut.w && side(slab, h.point) < slab.w))
    meshes.forEach((m, i) => { m.visible = was[i] })
    if (this.rigging?.aim && hit) return this.onAim?.(hit.point.toArray() as [number, number, number])
    if (this.laying && this.tiles && !drawing) { const s = this.tiles.hit(ray); if (s && (!hit || s.distance < hit.distance + 0.35)) return this.onSurface?.(s.surface.id) }
    if (saint && (!hit || saint.distance < hit.distance)) return this.onSaint?.(saint.object.name)
    if (!hit) return this.onPick?.(null)
    const mesh = hit.object as THREE.InstancedMesh, c = this.sets.get(mesh.name)!, place = this.bay!.places[mesh.name][c.shown[hit.instanceId ?? 0] ?? 0]
    this.onPick?.(mesh === c.glass ? (mesh.name.endsWith('front') ? 'rose' : 'window') : partAt(mesh.geometry, hit.face!.a), place?.id, mesh.name)
  }

  // ---- Collapse ----------------------------------------------------------------------------------
  /** Breaks the bay up ahead of time, so that it falls the moment Test is pressed. */
  foresee(cause: PartId) {
    if (!this.design || !this.bay || (this.wreck?.design === this.design && this.wreck.cause === cause)) return
    this.wreck = { design: this.design, cause, made: this.painter.run('shatter', this.design, cause, Object.fromEntries(Object.entries(this.bay!.sheets).map(([k, s]) => [k, s.base * PANE + s.count * PICK])), this.scope, this.belfry) }
  }

  async collapse(cause: PartId) {
    if (!this.bay) return
    this.foresee(cause)
    const { made, design } = this.wreck!, w = await made
    if (design !== this.design || this.crash) return
    if (isDrawing(this.view) || this.view === 'wire') this.setView('model')
    this.crash = { t: 0, cause, sets: Object.keys(w.stone).filter(k => this.sets.has(k)) }
    const rows = (this.bay.places.centre ?? []).length
    const ground = (r: Rubble, set: string) => {
      const g = new THREE.BufferGeometry(), at = this.bay!.places[set], put = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k))
      put('position', r.pos, 3); put('normal', r.nor, 3); put('uv', r.uv, 2); put('kind', r.kind, 1)
      // A graphics card reads from eight lists at once and no more, so what belongs together shares one.
      const n = r.tag.length, mix = new Float32Array(n * 9); for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) { mix[i * 9 + j] = r.chunk[i * 4 + j]; mix[i * 9 + 4 + j] = r.seed[i * 4 + j] } mix[i * 9 + 8] = r.tag[i] }
      const piece = new THREE.InterleavedBuffer(mix, 9); g.setAttribute('chunk', new THREE.InterleavedBufferAttribute(piece, 4, 0)); g.setAttribute('chunkSeed', new THREE.InterleavedBufferAttribute(piece, 4, 4)); g.setAttribute('chunkKind', new THREE.InterleavedBufferAttribute(piece, 1, 8))
      // One bay goes first and pulls its neighbours after it.
      const church = this.scope !== 'bay', front = cause === 'tower' || cause === 'spire', from = !church ? 0 : front ? this.bay!.plan.west : cause === 'crossing' || cause === 'fleche' || cause === 'dome' ? 0 : cause === 'footing' ? -(this.bay!.plan.corner + this.bay!.plan.east) / 2 : rows > 6 ? this.slice : 0, reach = (church && REACH[cause]) || Infinity, own = set === 'west front' || set === 'crossing' || set === 'belfry' || set.startsWith('dome')
      const wait = (far: number) => (!church || own ? 0 : far > reach ? 1e6 : far * 0.055)
      const spot = new THREE.InstancedInterleavedBuffer(new Float32Array(at.flatMap((p, i) => [p.x, p.z, Math.cos(p.turn), Math.sin(p.turn), wait(Math.hypot(p.x, p.z - from)), p.pane ?? i])), 6, 1), of = (name: string, size: number, off: number) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(spot, size, off))
      of('place', 4, 0); of('wait', 1, 4); of('pick', 1, 5)
      return g
    }
    this.send(true)
    for (const k of this.crash.sets) { const c = this.sets.get(k); if (!c) continue; if (c.stone && w.stone[k]) c.stone.geometry = ground(w.stone[k]!, k); if (c.glass && w.glass[k]) c.glass.geometry = ground(w.glass[k]!, k) }
    fall.time.value = 0; fall.low.value = this.bay.plan?.crypt?.floor ?? 0; if (cause === 'crypt' || cause === 'footing') { this.dig(this.bay, true); this.watch(cause) }
    this.heap(); this.dress(); this.lines(); this.invalidate(4)
  }
  /** Tells the falling stones how low the ground lies. */
  private heap() {
    const s = this.bay!.site, n = s ? 200 : 1, data = new Uint16Array(n * n); if (s) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = THREE.DataUtils.toHalfFloat(s.height((i + 0.5) * 2 - 200, (j + 0.5) * 2 - 200))
    const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; (fall.ground.value as THREE.Texture).dispose(); fall.ground.value = t
  }
  /** Brings the eye to where a crypt falls in, which no one could see from outside. */
  private watch(cause: PartId) {
    const c = this.bay!.plan.crypt; if (!c || this.view !== 'model') return
    const { g, corner, far } = this.bay!.plan
    // The choir that slides into its crypt is best seen from the south-east, outside.
    if (cause === 'footing') { this.orbit.target.set(0, g.H * 0.35, -corner); this.persp.position.set(g.H * 1.7, g.H * 1.5, -far - g.H * 1.1); this.orbit.update(); this.closeup = false; this.mood(); return }
    const x = c.ring ? (c.ring.ri + c.ring.ro) / 2 : 0, from = c.ring ? c.front + 2 : Math.max(c.start, -g.a) + corner * 0.6, up = Math.min(g.arcadeTop * 0.55, 7)
    this.orbit.target.set(x, c.floor, c.west - (c.kind === 'shrine' ? 1.6 : 7)); this.persp.position.set(x * 0.94, up, from); this.orbit.update(); this.closeup = true; this.mood()
  }
  reset() {
    if (!this.crash) return
    this.crash = null; fall.time.value = 0; this.wreck = null
    for (const c of this.sets.values()) c.key = ''
    this.muster(this.bay!); this.dig(this.bay!)
    this.dress(); this.lines(); this.castSun(); this.invalidate(4)
  }
  get fallen() { return !!this.crash }

  // ---- Frames ------------------------------------------------------------------------------------
  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now
    if (this.suspended || !this.bay) return
    if (this.inHand) this.toil(dt)
    if (this.view === 'walk') { this.stride(dt); this.adapt(dt); this.onPlace?.(this.stand()); if (!this.led && this.bay.scope === 'church') this.regard() } else if (this.square) this.drawOrbit.update(); else this.orbit.update()
    if (this.crash) {
      this.crash.t += dt
      if (this.crash.t < 14) { fall.time.value = this.crash.t; this.sun.shadow.needsUpdate = true; this.move() }
    }
    if (this.view === 'wire' && this.wiresStale) { this.wiresStale = false; this.rewire(this.bay.stone) }
    // Never let frames queue up behind the graphics card: that is felt as lag.
    if (this.pace.waiting > 1) return
    const scale = this.pace.scale(performance.now()), ratio = this.sharp * scale
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 1e-3) { this.renderer.setPixelRatio(ratio); this.invalidate() }
    this.tellSheet()
    const baking = !!this.bake
    this.gather(); this.rock(now)
    if (this.tiles?.tick(dt)) this.invalidate(2)
    if (this.dirty <= 0 && now > this.busy) return
    this.dirty--
    this.draw()
    this.pace.time((this.renderer.backend as unknown as { device: GPUDevice }).device.queue, baking)
  }

  private adapt(dt: number) {
    const p = this.persp.position, want = this.dark || indoors(this.bay!, p.x, p.y, p.z) ? 1 : 0, lit = this.dark ? 1 : 0, lamp = this.materials.lantern
    if (Math.abs(lamp.value - lit) > 0.002) { lamp.value += (lit - lamp.value) * (1 - Math.exp(-dt * 2.5)); this.invalidate(1) }
    if (Math.abs(want - this.shade) < 0.004) { if (want !== this.shade) this.mood(want); return }
    this.mood(this.shade + (want - this.shade) * (1 - Math.exp(-dt * 1.5))); this.invalidate(1)
  }

  draw() {
    // Until the true light has gathered, a faint even light lets the vault be seen.
    const bells = this.view === 'model' && this.amongBells()
    if (this.closeup && !bells && (this.view !== 'model' || !indoors(this.bay!, this.persp.position.x, this.persp.position.y, this.persp.position.z))) { this.closeup = false; this.mood() }
    if (this.view !== 'walk') this.materials.lantern.value = bells ? 1 : 0
    this.sky.intensity = this.closeup ? FAINT * 2.5 : this.view !== 'walk' || this.lit || this.bake?.pass ? 0 : FAINT * this.shade * (1 - 0.85 * this.night) * (1 - (this.bake && this.grid ? this.bake.at / (this.grid.resolution.x * this.grid.resolution.y * this.grid.resolution.z) : 0))
    const shadow = this.sun.shadow as N, day = this.sun.visible, flat = isDrawing(this.view) || this.view === 'wire'
    if (day && !flat && !this.stained) { this.stained = true; this.materials.glass.stain.draw(this.renderer, shadow.camera, shadow.matrix) }
    const T = this.tiles
    if (T) {
      T.group.visible = !flat && !this.crash; if (flat) T.rim.visible = false
      T.layer.room.glow.value = 0.35 * (day ? 1 : 0.15)
      // Gold shows the room about it, so it waits until the room is lit.
      if (T.stale && (this.lit || (this.bake?.pass && this.bake.at === 0)) && this.view === 'walk' && !T.layer.busy && !shadow.needsUpdate && shadow.map) { this.send(true); T.reflect(this.renderer, this.scene, new THREE.Vector3(0, this.bay!.dims.H * 0.3, this.bay!.scope !== 'bay' ? this.bay!.plan.corner : 0)) }
    }
    if (this.saints.group.visible) { this.saints.near(this.persp.position); this.taper() }
    this.send(!flat && (shadow.needsUpdate || !shadow.map))
    if (!isDrawing(this.view) && this.view !== 'wire' && !shadow.map) { this.renderer.render(this.scene, this.persp); if (!shadow.map) return this.invalidate(2) }
    this.pipeline().render()
  }

  private pipeline() {
    const kind = isDrawing(this.view) ? (this.cutter ? 'sheet' : 'drawing') : this.view === 'wire' ? (this.square ? 'wire flat' : 'wire') : this.metered && electric ? 'lux' : this.view === 'walk' ? 'walk' : 'model'
    let p = this.pipes.get(kind)
    if (!p) { p = new THREE.RenderPipeline(this.renderer); p.outputColorTransform = false; p.outputNode = this.compose(kind); this.pipes.set(kind, p) }
    return p
  }

  private compose(kind: string): N {
    const cam = kind === 'drawing' || kind === 'sheet' || kind === 'wire flat' ? this.ortho : this.persp, plain = (c: N) => renderOutput(c, THREE.NoToneMapping, THREE.SRGBColorSpace)
    const over = (base: N) => { const o = pass(this.overlay, cam, { samples: 4 }).getTextureNode(); return vec4(mix(base.rgb, plain(vec4(o.rgb.div(o.a.max(0.001)), 1)).rgb, o.a), 1) }
    const beauty = pass(this.scene, cam)
    if (kind.startsWith('wire')) {
      const c = pass(this.wires as unknown as THREE.Scene, cam, { samples: 4 }).getTextureNode()
      return over(vec4(plain(vec4(vec3(0.004, 0.008, 0.016).add(c.rgb), 1)).rgb, 1))
    }
    if (kind === 'sheet') {
      // On white paper the lines laid over the drawing are darkened until they can be read.
      const ink = this.press!, base = ink.compose(beauty, this.ortho), o = pass(this.overlay, cam, { samples: 4 }).getTextureNode(), c = plain(vec4(o.rgb.div(o.a.max(0.001)), 1)).rgb
      return vec4(mix(base.rgb, c.mul(mix(float(1), float(0.55), ink.white)), o.a), 1)
    }
    if (kind === 'drawing') return over(this.ink(beauty, this.ortho))
    if (kind === 'lux') { beauty.overrideMaterial = electric!.meter; const c = beauty.getTextureNode('output'), d = beauty.getTextureNode('depth'); return over(vec4((fxaa(plain(vec4(mix(c.rgb, vec3(0.006, 0.006, 0.012), smoothstep(0.999999, 1, d.r)), 1))) as N).rgb, 1)) }
    beauty.setMRT(mrt({ output, normal: vec4(normalView.mul(0.5).add(0.5), 1) }))
    const color = beauty.getTextureNode('output'), depth = beauty.getTextureNode('depth'), normal = beauty.getTextureNode('normal')
    const occ = ao(depth, (TSL as N).sample((uv: N) => normal.sample(uv).rgb.mul(2).sub(1).normalize()), cam) as N
    occ.resolutionScale = 0.5; occ.radius.value = 1.1; occ.scale.value = 1.15
    let c: N = color.rgb.mul(mix(float(1), occ.getTextureNode().r, kind === 'walk' ? 0.8 : 0.7))
    if (kind === 'walk') {
      const air = gaussianBlur(rtt(this.beams(depth, cam), null, null, { resolutionScale: 0.25, type: THREE.HalfFloatType } as never), vec2(1), 2) as N
      c = c.add(air.rgb)
    }
    if (electric) c = c.mul(this.squint)
    const glow = bloom(vec4(c, 1), 0.3, 0.75, 0.55) as N; glow.strength = this.bloomed
    const out = fxaa(renderOutput(vec4(c.add(glow.rgb).mul(this.exposure), 1), THREE.AgXToneMapping, THREE.SRGBColorSpace)) as N
    // A little more depth than the neutral film gives.
    const graded = Fn(() => { const v = out.rgb.toVar(), l = dot(v, vec3(0.2126, 0.7152, 0.0722)); return mix(vec3(l), v, 1.16).sub(0.5).mul(this.contrast).add(0.5).clamp(0, 1) })()
    return over(vec4(graded, 1))
  }

  /** Sunlight caught by dust, coloured by the glass it came through. */
  private beams(depth: N, cam: THREE.Camera): N {
    const inv = uniform((cam as THREE.PerspectiveCamera).projectionMatrixInverse), world = uniform(cam.matrixWorld), sm = uniform(this.sun.shadow.matrix), shadow = texture((this.sun.shadow.map as N).depthTexture)
    const G = this.materials.glass
    return Fn(() => {
      const uv = screenUV, vp = getViewPosition(uv, depth.sample(uv).r, inv), end = world.mul(vec4(vp, 1)).xyz, eye = world.mul(vec4(0, 0, 0, 1)).xyz
      const ray = end.sub(eye).toConst(), len = min(ray.length(), 95).toConst(), dir = ray.normalize().toConst(), sum = vec3(0).toVar(), steps = 18
      const jitter = interleavedGradientNoise(screenCoordinate)
      Loop(steps, ({ i }: { i: N }) => {
        const p = eye.add(dir.mul(len.mul(float(i).add(jitter).div(steps)))).toConst(), h = sm.mul(vec4(p, 1)), s = h.xyz.div(h.w).toConst()
        const open = shadow.sample(vec2(s.x, s.y.oneMinus())).compare(s.z).r
        If(open.greaterThan(0), () => { sum.addAssign(G.tint(p, 2.5).mul(open).mul(this.materials.indoors.at(p))) })
      })
      const mu = dot(dir, G.sun), g = float(0.55), phase = g.mul(g).oneMinus().div(g.mul(g).add(1).sub(g.mul(mu).mul(2)).max(0.001).pow(1.5)).mul(0.08)
      return vec4(sum.div(steps).mul(len).mul(this.haze).mul(G.sunColor).mul(phase.add(0.03)), 1)
    })()
  }

  /** Turns normals and depth into an inked drawing on dark paper: outlines, creases, and solid stone where the cut passes. */
  private ink(beauty: N, cam: THREE.OrthographicCamera): N {
    beauty.setMRT(mrt({ output, normal: vec4(0.5, 0.5, 1, 0) }))
    const tint = beauty.getTextureNode('output'), nor = beauty.getTextureNode('normal'), depth = beauty.getTextureNode('depth'), range = cam.far - cam.near
    return Fn(() => {
      const uv = screenUV, px = vec2(1).div(screenSize), at = (x: number, y: number) => uv.add(px.mul(vec2(x, y)))
      const c = nor.sample(uv).toConst(), d = depth.sample(uv).r.mul(range).toConst()
      const edge = float(0).toVar()
      for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const n = nor.sample(at(x, y)), q = depth.sample(at(x, y)).r.mul(range)
        edge.assign(max(edge, smoothstep(0.12, 0.5, n.rgb.sub(c.rgb).length()).mul(0.75)))
        edge.assign(max(edge, smoothstep(0.12, 0.6, q.sub(d).abs())))
        edge.assign(max(edge, n.a.sub(c.a).abs()))
      }
      const solid = c.a, t = tint.sample(uv), any = smoothstep(range - 2, range - 6, d)
      const paper = vec3(0.045, 0.068, 0.105), far = smoothstep(195, 260, d), wash = mix(paper, t.rgb.mul(vec3(0.2, 0.26, 0.33)), any.mul(0.5).mul(far.oneMinus()))
      const line = mix(vec3(0.72, 0.82, 0.93), vec3(0.3, 0.4, 0.52), far)
      const poche = t.rgb.mul(vec3(0.86, 0.84, 0.78))
      return vec4(mix(mix(wash, poche, solid), line, edge.mul(solid.mul(0.6).oneMinus())), 1)
    })()
  }
}
