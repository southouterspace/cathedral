import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import { buildBay, type Part, type Piece } from '../build/bay'
import { partAt, placeMatrix, places, SETS, toGeometry, type PaneName, type SetName, type Shape } from '../build/pack'
import type { Rubble, Wreck } from '../build/shatter'
import type { TraceryPlan } from '../build/shapes'
import { PARTS } from '../build/stone'
import type { BayDesign } from '../model/params'
import type { Analysis, PartId } from '../structure/analyse'
import { fall, Materials, STATUS_COLOR } from './materials'
import { disposeGroup, geometryLines, ribLines, thrustLines, traceLines } from './overlay'
import { daylight, skyTexture, sunDirection, type SkyTime } from './sun'
import { paintSurfaces } from './textures'
import { Hand, latest } from '../work/client'
import { Pace } from './pace'
import { guides, type FigureView, type Guide } from '../model/figure'
import { derive, PIED } from '../model/params'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, Loop, texture, uniform, pass, mrt, output, normalView, screenUV, screenCoordinate, screenSize, interleavedGradientNoise, getViewPosition, vec2, vec3, vec4, float, mix, dot, max, min, smoothstep, renderOutput, rtt } = TSL as unknown as Record<string, N>

export type View = 'walk' | 'model' | 'section' | 'elevation' | 'plan' | 'wire'
/** Which way a drawing looks. `free` turns in space; `nave` stands in the middle and looks at the inside wall. */
export type Face = 'free' | 'front' | 'side' | 'nave'
export const isDrawing = (v: View) => v === 'section' || v === 'elevation' || v === 'plan'

/** The windows, and the set of pieces that each belongs to. */
const PANES: Record<PaneName, SetName> = { window: 'panel', aisle: 'panel', wall: 'end' }
const MOST = 16
const EYE = 1.68

export class Viewer {
  renderer!: THREE.WebGPURenderer
  scene = new THREE.Scene()
  overlay = new THREE.Scene()
  persp = new THREE.PerspectiveCamera(50, 1, 0.08, 600)
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600)
  materials = new Materials()
  sun = new THREE.DirectionalLight(0xffffff, 1)
  sky = new THREE.HemisphereLight(0xffffff, 0x8a8478, 0)
  view: View = 'model'
  face: Face = 'free'
  bay?: Shape
  onPick?: (p: Part | null) => void
  onLock?: (locked: boolean) => void
  onLight?: (progress: number) => void
  /** A line of the figure has been moved; `done` when it is let go. */
  onShape?: (p: Partial<BayDesign>, done: boolean) => void
  /** What to say beside the pointer about the line under it. */
  onGuide?: (g: { x: number; y: number; name: string; ratio: string; size: string; snapped: boolean; held: boolean } | null) => void
  /** Set while the still renderer owns the canvas. */
  suspended = false

  private host: HTMLElement
  private group = new THREE.Group()
  private stone = {} as Record<SetName, THREE.InstancedMesh>
  private depth = {} as Record<SetName, THREE.InstancedMesh>
  private glass = {} as Record<PaneName, THREE.InstancedMesh>
  private wires = new THREE.Group()
  private smith = new Hand()
  private painter = new Hand()
  /** The same building without its carving, for gathering bounced light quickly. */
  private plain = new THREE.Group()
  private ground: THREE.Mesh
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
  private crash: { t: number; cause: PartId } | null = null
  private exposure = uniform(1) as N
  private haze = uniform(0.03) as N
  private showForces = true; private showGeometry = true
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
    ;(this.ground.material as N).opacityNode = smoothstep(330, 60, (TSL as N).positionWorld.xz.length())
    this.ground.position.y = -0.04; this.ground.receiveShadow = true
    // The whole building is a handful of meshes, each drawn once for all its copies.
    const make = (material: THREE.Material, solid: boolean, n = MOST * 2 + 2) => {
      const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), material, n)
      mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = solid; mesh.count = 0; mesh.visible = false; this.group.add(mesh)
      return mesh
    }
    for (const k of SETS) { this.stone[k] = make(this.materials.stone, true); this.depth[k] = make(this.materials.depth, false); this.depth[k].renderOrder = -1 }
    for (const k of Object.keys(PANES) as PaneName[]) this.glass[k] = make(this.materials.pane(k), false)
    this.scene.add(this.group, this.ground, this.sun, this.sun.target, this.sky, this.wires, this.plain)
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
    this.orbit.enableDamping = true; this.orbit.maxDistance = 220; this.orbit.minDistance = 2; this.orbit.maxPolarAngle = Math.PI * 0.55
    this.drawOrbit = new OrbitControls(this.ortho, r.domElement)
    this.drawOrbit.enableRotate = false; this.drawOrbit.screenSpacePanning = true; this.drawOrbit.enabled = false
    this.drawOrbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    for (const c of [this.orbit, this.drawOrbit]) c.addEventListener('change', () => this.move())
    this.listen(r.domElement); this.grasp(r.domElement)
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.host)
    this.resize()
    this.setTime(this.time)
    void paintSurfaces().then(() => { this.ready = true; this.invalidate(3) }, e => console.error(e))
    r.setAnimationLoop(t => this.frame(t))
  }

  dispose() {
    this.smith.end(); this.painter.end()
    this.observer?.disconnect(); this.renderer?.setAnimationLoop(null); this.renderer?.dispose(); this.renderer?.domElement.remove()
  }
  /** Asks for more frames. Large changes keep drawing for a while, because new materials arrive when they have compiled. */
  invalidate(n = 2) { this.dirty = Math.max(this.dirty, n); if (n > 2) this.busy = performance.now() + 2500 }
  private busy = 0
  private move() { this.pace.moved = performance.now(); this.invalidate() }

  // ---- Building ----------------------------------------------------------------------------------
  /** True once the stone has its texture. */
  ready = false
  /** The bay is carved on another thread; the newest design always wins. */
  setDesign = latest((d: BayDesign) => this.smith.run('shape', d), (s, d) => this.show(s, d))

  private show(shape: Shape, d: BayDesign) {
    this.reset()
    this.design = d; this.bay = shape; this.wreck = null
    for (const k of SETS) this.wear(this.stone[k], toGeometry(shape.stone[k]), this.depth[k])
    for (const k of Object.keys(PANES) as PaneName[]) this.wear(this.glass[k], toGeometry(shape.glass[k]))
    this.windows()
    this.assemble()
    // A building that has grown or shrunk a good deal is stepped back from, or drawn nearer to.
    if (this.held) this.framedH = shape.dims.H
    else if (Math.abs(shape.dims.H / this.framedH - 1) > 0.15) { this.framed.clear(); if (this.view !== 'walk') this.home() }
  }

  private wear(mesh: THREE.InstancedMesh, g: THREE.BufferGeometry, ...also: THREE.InstancedMesh[]) {
    const old = mesh.geometry
    for (const m of [mesh, ...also]) { m.geometry = g; m.boundingSphere = null; m.boundingBox = null }
    if (old !== g) old.dispose()
  }

  private painted: Partial<Record<PaneName, string>> = {}
  /** Repaints only the windows whose pattern has changed, and lets the old glass stand until the new is ready. */
  private paintGlass = latest(async (jobs: { k: PaneName; plan: TraceryPlan; kind: BayDesign['glass']; seed: number; key: string }[]) => {
    for (const j of jobs) {
      if (this.painted[j.k] === j.key) continue
      const image = await this.painter.run('window', j.plan, j.kind, j.seed), t = new THREE.CanvasTexture(image as unknown as HTMLCanvasElement)
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
      const G = this.materials.glass, node = { window: G.highTex, aisle: G.lowTex, wall: G.endTex }[j.k], before = node.value
      node.value = t; this.painted[j.k] = j.key
      if (before !== G.blank) setTimeout(() => before.dispose(), 500)
      if (this.lit) this.relight(300)
      this.invalidate(3)
    }
  }, () => {})

  private windows() {
    const b = this.bay!
    this.materials.glass.setWindows(b.dims, b.window, b.aisleWindow, b.endWindow, this.bays)
    this.paintGlass(([['window', b.window, 3], ['aisle', b.aisleWindow, 8], ['wall', b.endWindow, 5]] as const).map(([k, plan, seed]) => ({
      k, plan, seed, kind: this.design.glass, key: JSON.stringify([this.design.glass, plan.half, plan.sill, plan.spring, plan.lancets, plan.roses], (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v)),
    })))
  }

  setBays(n: number) { if (n === this.bays) return; this.bays = n; if (this.bay) { this.windows(); this.assemble(); this.framed.clear() } }
  get bayCount() { return this.bays }

  private assemble() {
    const L = this.bay!.dims.L, n = this.bays
    const lay = (mesh: THREE.InstancedMesh, set: SetName) => { const at = places(set, L, n); at.forEach((p, i) => mesh.setMatrixAt(i, placeMatrix(p))); mesh.count = at.length; mesh.instanceMatrix.needsUpdate = true }
    for (const k of SETS) { lay(this.stone[k], k); lay(this.depth[k], k) }
    for (const k of Object.keys(PANES) as PaneName[]) lay(this.glass[k], PANES[k])
    this.dress(); this.lines()
    this.wiresStale = this.doubleStale = true
    this.castSun(); this.relight(500)
    if (!this.framed.has(this.aspect)) this.home()
    this.invalidate(4)
  }

  /** Gives the building the material that suits the current view. */
  private dress() {
    const drawing = isDrawing(this.view), wire = this.view === 'wire', M = this.materials, down = !!this.crash
    for (const k of SETS) {
      const on = !wire && this.stone[k].count > 0 && (k !== 'end' || this.view === 'walk')
      this.stone[k].visible = on; this.stone[k].material = drawing ? M.drawn : down && k !== 'end' ? M.rubble : M.stone
      this.depth[k].visible = on && !drawing && !down
    }
    for (const k of Object.keys(PANES) as PaneName[]) {
      this.glass[k].visible = !wire && this.glass[k].count > 0 && (k !== 'wall' || this.view === 'walk')
      this.glass[k].material = drawing ? M.drawnGlass : M.pane(k, down && k !== 'wall')
    }
    this.ground.visible = this.view === 'model' || this.view === 'walk'
    this.wires.visible = wire
  }

  setAnalysis(a: Analysis) {
    this.analysis = a; this.lines(); this.paint(); this.invalidate()
    clearTimeout(this.omen); if (a.status === 'fails') this.omen = setTimeout(() => this.foresee(a.worst.part), 400)
  }
  private omen?: ReturnType<typeof setTimeout>
  /** Points out some parts, and the outlines that the given choices shape. */
  setHint(h: { parts: Part[]; keys: (keyof BayDesign)[] } | null) { this.hint = h; this.lines(); this.paint(); this.invalidate() }
  private hint: { parts: Part[]; keys: (keyof BayDesign)[] } | null = null
  select(p: Part | null) { this.selected = p; this.paint(); this.invalidate() }
  setOverlays(o: { forces: boolean; geometry: boolean }) { this.showForces = o.forces; this.showGeometry = o.geometry; this.lines(); this.paint(); this.invalidate() }

  private paint() {
    const worst = new Map<Part, 'risk' | 'fails'>(), under: Record<PartId, Part> = { vault: 'vault', flyer: 'flyer', buttress: 'buttress', pier: 'pier', wall: 'wall', ground: 'floor' }
    if (this.showForces) for (const c of this.analysis?.checks ?? []) if (c.status !== 'stands' && worst.get(under[c.part]) !== 'fails') worst.set(under[c.part], c.status)
    for (const p of PARTS) {
      const s = worst.get(p), on = p === this.selected, lit = this.hint?.parts.includes(p)
      this.materials.mark(p, lit ? '#8cc8ff' : on ? '#5aa9ff' : s ? STATUS_COLOR[s] : '#ffffff', lit ? 0.85 : this.view === 'walk' ? 0 : on ? 0.55 : s ? (isDrawing(this.view) ? 0.6 : 0.5) : 0)
    }
  }

  private lines() {
    for (const c of [...this.overlay.children]) disposeGroup(c)
    if (!this.bay || this.crash) return
    if (this.hint?.keys.length) { const t = traceLines(this.bay, this.hint.keys, this.bays, isDrawing(this.view) || this.view === 'wire'); if (t) this.overlay.add(t) }
    if (this.view === 'walk') return
    const g = this.bay.dims, plan = this.view === 'plan', z = this.front
    if (this.showGeometry) this.overlay.add(geometryLines(this.design, g, this.sheet, z, (this.bays / 2) * g.L, this.held?.guide.id ?? this.under ?? this.hint?.keys.find(k => k.startsWith('figure'))))
    if (plan) this.overlay.add(ribLines(g))
    if (this.showForces && this.analysis && !plan && this.sheet !== 'elevation') this.overlay.add(thrustLines(this.analysis, z, this.view === 'section' ? 3.2 : 2.6))
  }

  /** The sheet that the figure is drawn on, and how far forward it stands. */
  private get sheet(): FigureView {
    if (this.view === 'section' || this.view === 'plan') return this.view
    return !this.square ? 'other' : this.face === 'front' ? 'section' : 'elevation'
  }
  private get front() { const L = this.bay!.dims.L; return this.view === 'section' ? 0.2 : this.sheet === 'elevation' ? 0 : (this.bays / 2) * L + 0.05 }

  /** The frame of creases is traced on another thread too. The last one stays until its successor is ready. */
  private rewire = latest((stone: Shape['stone']) => this.smith.run('wires', stone), edges => {
    for (const c of [...this.wires.children]) { (c as THREE.LineSegments).geometry.dispose(); c.removeFromParent() }
    for (const k of ['frame', 'panel', 'centre'] as const) for (const p of places(k, this.bay!.dims.L, this.bays)) {
      let g = this.traced.get(edges[k])
      if (!g) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(edges[k].pos, 3)); g.setAttribute('kind', new THREE.BufferAttribute(edges[k].kind, 1)); this.traced.set(edges[k], g) }
      const l = new THREE.LineSegments(g, this.materials.wire); l.rotation.y = p.turn; l.position.z = p.z; this.wires.add(l)
    }
    this.invalidate(3)
  })
  private traced = new WeakMap<object, THREE.BufferGeometry>()

  // ---- Light -------------------------------------------------------------------------------------
  setTime(t: SkyTime) {
    this.time = t
    const dir = sunDirection(t), L = daylight(dir), G = this.materials.glass
    G.sun.value.copy(dir); G.sunColor.value.copy(L.sun).multiplyScalar(9 * L.power); G.sky.value = L.level
    this.sun.visible = L.power > 0.001
    const old = this.scene.background as THREE.Texture | null, tex = skyTexture(dir)
    this.scene.background = tex; this.day = tex
    if (old) setTimeout(() => old.dispose(), 1000)
    this.castSun(); this.relight(120); this.mood(); this.invalidate(4)
  }

  private day: THREE.Texture | null = null
  private mood() {
    const inside = this.view === 'walk'
    // Indoors the open sky is seen only through glass, so its reflection is not worth looking up.
    this.scene.environment = inside ? null : this.day; this.scene.environmentIntensity = 0.62
    if (this.grid) this.grid.visible = inside
    this.exposure.value = inside ? 2.1 / Math.max(0.35, this.materials.glass.sky.value) : 0.62 / Math.max(0.4, this.materials.glass.sky.value)
  }

  private castSun() {
    if (!this.bay) return
    const g = this.bay.dims, w = g.outer + g.bd + 2, h = g.wallTop + g.roofRise, l = (this.bays * g.L) / 2 + 2, R = Math.hypot(w, h / 2, l), cam = this.sun.shadow.camera
    this.sun.target.position.set(0, h / 2, 0); this.sun.position.copy(this.materials.glass.sun.value).multiplyScalar(R + 20).add(this.sun.target.position)
    cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = R * 2 + 40; cam.updateProjectionMatrix()
    this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld()
    this.sun.shadow.needsUpdate = true
  }

  /** Bounced light is gathered again once the hand rests. */
  private relight(wait: number) { this.bake = null; this.bakeWait = performance.now() + wait; this.lit = false }
  lit = false

  private gather() {
    if (this.view !== 'walk' || !this.bay || this.crash || this.lit || (this.sun.visible && (!this.sun.shadow.map || this.sun.shadow.needsUpdate))) return
    if (!this.bake) {
      if (performance.now() < this.bakeWait) return
      const g = this.bay.dims, w = 2 * (g.outer - 0.7), h = g.H, l = this.bays * g.L
      const nx = 6, ny = Math.min(10, Math.round(h / 4)), nz = Math.min(16, Math.max(3, Math.round(l / 3.6)))
      const k = `${w.toFixed(2)}|${h.toFixed(2)}|${l.toFixed(2)}`
      if (!this.grid || this.grid.userData.k !== k) {
        this.grid?.removeFromParent(); this.grid?.dispose()
        this.grid = new LightProbeGrid(w, h, l, nx, ny, nz); this.grid.position.set(0, h / 2, 0); this.grid.userData.k = k
        this.grid.updateBoundingBox(); this.scene.add(this.grid)
      }
      this.grid.visible = true; this.bake = { pass: 0, at: 0 }
    }
    if (this.doubleStale) { this.double(this.design); return }
    const res = this.grid!.resolution, total = res.x * res.y * res.z, step = Math.min(this.pace.probes, total - this.bake.at)
    // The shadows of the carved building already lie ready, and serve its double as well.
    const shadow = this.sun.shadow; Object.defineProperty(shadow, 'needsUpdate', { get: () => false, set: () => {}, configurable: true })
    this.plain.visible = true; this.group.visible = false; this.materials.glass.gathering.value = 1
    try { this.grid!.bake(this.renderer, this.scene, { cubemapSize: 16, near: 0.1, far: 200, start: this.bake.at, count: step, pass: this.bake.pass }) }
    finally {
      this.plain.visible = false; this.group.visible = true; this.materials.glass.gathering.value = 0
      Object.defineProperty(shadow, 'needsUpdate', { value: false, writable: true, configurable: true })
    }
    this.bake.at += step
    if (this.bake.at >= total) { this.bake = { pass: this.bake.pass + 1, at: 0 }; if (this.bake.pass > 2) { this.bake = null; this.lit = true } }
    this.onLight?.(this.lit ? 1 : (this.bake!.pass * total + this.bake!.at) / (3 * total))
    this.invalidate()
  }
  pace = new Pace()
  /** Pixels by which the middle of the free space lies left of the middle of the window. */
  aside = 50

  private double = latest((d: BayDesign) => this.painter.run('double', d, this.bays), (made, d) => {
    if (d !== this.design) return
    for (const c of [...this.plain.children]) { (c as THREE.Mesh).geometry.dispose(); c.removeFromParent() }
    // One mesh for each bay, so that a probe looking east need not draw the west.
    for (const p of made.stone) { const m = new THREE.Mesh(toGeometry(p), this.materials.plain); m.receiveShadow = true; this.plain.add(m) }
    for (const k of Object.keys(PANES) as PaneName[]) if (made.glass[k].idx.length) this.plain.add(new THREE.Mesh(toGeometry(made.glass[k]), this.materials.pane(k)))
    this.doubleStale = false; this.invalidate()
  })

  // ---- Views -------------------------------------------------------------------------------------
  /** Drawn square on, without perspective. */
  private get square() { return isDrawing(this.view) || (this.view === 'wire' && this.face !== 'free') }
  private get aspect() { return this.view === 'elevation' || this.view === 'wire' ? `${this.view} ${this.face}` : this.view }

  setView(v: View, face: Face = v === 'elevation' ? 'nave' : 'free') {
    const was = this.view; this.view = v; this.face = face
    if (was === 'walk' && v !== 'walk') document.exitPointerLock?.()
    this.orbit.enabled = v === 'model' || (v === 'wire' && !this.square); this.drawOrbit.enabled = this.square
    this.persp.fov = v === 'walk' ? 68 : 42
    this.mood()
    if (this.bay) { this.dress(); this.lines(); this.paint(); this.aim(); this.castSun() }
    if (v === 'walk') { this.persp.position.copy(this.pos); this.look(); if (!this.lit) this.relight(0) }
    else if (!this.framed.has(this.aspect) || was === 'walk' || this.square) this.home()
    this.resize(); this.invalidate(4)
  }

  /** Points the cutting plane for the drawings. */
  private aim() {
    const g = this.bay!.dims, M = this.materials
    M.slab.value.set(0, 0, 1, 1e6)
    if (this.view === 'section') { const z = this.bays % 2 ? 0 : g.L / 2; M.cut.value.set(0, 0, -1, -z - 0.001); M.slab.value.set(0, 0, -1, -z + g.L * 0.75) }
    else if (this.view === 'elevation' && this.face === 'nave') { M.cut.value.set(1, 0, 0, 0.001) }
    else if (this.view === 'plan') M.cut.value.set(0, -1, 0, -Math.min(4.2, g.capital * 0.6))
    else M.cut.value.set(0, 0, 1, -1e6)
  }

  home() {
    if (!this.bay) return
    const g = this.bay.dims, c = this.ortho, w = g.outer + g.bd
    this.framed.add(this.aspect); this.framedH = this.bay!.dims.H
    if (this.view === 'walk') { this.pos.set(0, EYE, (this.bays * g.L) / 2 - 2.2); this.yaw = 0; this.pitch = 0.2; this.persp.position.copy(this.pos); this.look(); return }
    if (!this.square) {
      const h = g.wallTop + g.roofRise
      this.orbit.target.set(0, h * 0.46, 0)
      this.persp.position.set(w * 1.3 + this.bays * 1.5, h * 0.62, (this.bays * g.L) / 2 + h * 1.55); this.orbit.update(); return
    }
    const h = g.wallTop + g.roofRise, half = this.view === 'plan' ? g.L * 0.75 : h / 2, wide = this.sheet === 'elevation' ? (this.bays * g.L) / 2 : w
    const t = new THREE.Vector3(0, this.view === 'plan' ? 0 : h / 2, 0)
    c.up.set(0, this.view === 'plan' ? 0 : 1, this.view === 'plan' ? -1 : 0)
    c.position.copy(t).add(this.sheet === 'section' ? new THREE.Vector3(0, 0, 200) : this.sheet === 'elevation' ? new THREE.Vector3(-200, 0, 0) : new THREE.Vector3(0, 200, 0))
    this.drawOrbit.dispose()
    this.drawOrbit = Object.assign(new OrbitControls(c, this.renderer.domElement), { enableRotate: false, screenSpacePanning: true })
    this.drawOrbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    this.drawOrbit.addEventListener('change', () => this.move())
    this.drawOrbit.target.copy(t)
    const { clientWidth: W, clientHeight: H } = this.host
    // Leave room for the panels at either side.
    const free = Math.max(0.35, 1 - 640 / W)
    c.zoom = Math.min((this.view === 'elevation' || this.view === 'wire' ? H - 240 : H * 0.8) / (half * 2), (W * free) / (wide * 2)) * ((this.ortho.top * 2) / H)
    const aside = (this.aside * ((this.ortho.top * 2) / c.zoom)) / H, right = this.sheet === 'elevation' ? new THREE.Vector3(0, 0, aside) : new THREE.Vector3(aside, 0, 0)
    c.position.add(right); this.drawOrbit.target.add(right)
    c.updateProjectionMatrix(); this.drawOrbit.update()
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

  get exposureNow(): number { return this.exposure.value }
  get currentDesign() { return this.design }
  /** Every piece on its own, for the still renderer. */
  stones(): { matrix: THREE.Matrix4; piece: Piece }[] {
    const b = buildBay(this.design), sets = this.view === 'walk' ? SETS : SETS.filter(k => k !== 'end')
    return sets.flatMap(k => places(k, b.dims.L, this.bays).flatMap(p => { const matrix = placeMatrix(p); return b[k].map(piece => ({ matrix, piece })) }))
  }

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
    addEventListener('keydown', e => { if (this.view === 'walk' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) && /^(Key[WASD]|Arrow|Shift)/.test(e.code)) { this.keys.add(e.code); if (e.code.startsWith('Arrow') && document.activeElement === el) e.preventDefault() } })
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear())
  }
  private look() { this.persp.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.persp.updateMatrixWorld(); this.move() }

  private stride(dt: number) {
    const k = this.keys, on = (...c: string[]) => (c.some(x => k.has(x)) ? 1 : 0)
    const f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), speed = on('ShiftLeft', 'ShiftRight') ? 5.2 : 2.1
    const want = new THREE.Vector3(s, 0, -f); if (want.lengthSq()) want.normalize().multiplyScalar(speed).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw)
    this.vel.lerp(want, 1 - Math.exp(-dt * 9))
    if (this.vel.lengthSq() < 1e-4) return
    const g = this.bay!.dims, p = this.pos.addScaledVector(this.vel, dt), lx = g.outer - 1, lz = (this.bays * g.L) / 2 - 0.6
    p.x = THREE.MathUtils.clamp(p.x, -lx, lx); p.z = THREE.MathUtils.clamp(p.z, -lz, lz)
    // Piers push you round them.
    const R = g.D * 0.75 + 0.35
    for (let i = 0; i <= this.bays; i++) for (const q of [1, -1]) { const dx = p.x - q * g.a, dz = p.z - (i - this.bays / 2) * g.L, d = Math.hypot(dx, dz); if (d < R && d > 1e-3) { p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d) } }
    this.persp.position.copy(p); this.move()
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
    if (!this.bay || !this.showGeometry || this.view === 'walk' || this.crash || this.suspended || !this.touch(e.clientX, e.clientY)) return null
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
    el.addEventListener('pointermove', e => { if (this.held || e.buttons) return; const g = this.guideAt(e); hover(g); this.tell(e, g) })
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
    const drawing = isDrawing(this.view), meshes: THREE.Object3D[] = [...SETS.slice(0, 3).map(k => this.stone[k]), this.glass.window, this.glass.aisle]
    const was = meshes.map(m => m.visible); meshes.forEach(m => { m.visible = true })
    const hit = ray.intersectObjects(meshes, false).find(h => !drawing || (side(cut, h.point) > cut.w && side(slab, h.point) < slab.w))
    meshes.forEach((m, i) => { m.visible = was[i] })
    this.onPick?.(!hit ? null : hit.object === this.glass.window || hit.object === this.glass.aisle ? 'window' : partAt((hit.object as THREE.Mesh).geometry, hit.face!.a))
  }

  // ---- Collapse ----------------------------------------------------------------------------------
  /** Breaks the bay up ahead of time, so that it falls the moment Test is pressed. */
  foresee(cause: PartId) {
    if (!this.design || (this.wreck?.design === this.design && this.wreck.cause === cause)) return
    this.wreck = { design: this.design, cause, made: this.painter.run('shatter', this.design, cause) }
  }

  async collapse(cause: PartId) {
    if (!this.bay) return
    this.foresee(cause)
    const { made, design } = this.wreck!, w = await made
    if (design !== this.design || this.crash) return
    if (isDrawing(this.view) || this.view === 'wire') this.setView('model')
    this.crash = { t: 0, cause }
    const ground = (r: Rubble, set: SetName) => {
      const g = new THREE.BufferGeometry(), at = places(set, this.bay!.dims.L, this.bays), put = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k))
      put('position', r.pos, 3); put('normal', r.nor, 3); put('uv', r.uv, 2); put('kind', r.kind, 1); put('chunk', r.chunk, 4); put('chunkSeed', r.seed, 4); put('chunkKind', r.tag, 1)
      g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap(p => [p.z, Math.cos(p.turn), Math.sin(p.turn)])), 3))
      return g
    }
    for (const k of ['frame', 'panel', 'centre'] as const) if (w.stone[k]) this.stone[k].geometry = ground(w.stone[k], k)
    for (const k of ['window', 'aisle'] as const) if (w.glass[k]) this.glass[k].geometry = ground(w.glass[k], 'panel')
    fall.time.value = 0; this.dress(); this.lines(); this.invalidate(4)
  }
  reset() {
    if (!this.crash) return
    this.crash = null; fall.time.value = 0; this.wreck = null
    for (const k of SETS) this.wear(this.stone[k], this.depth[k].geometry)
    for (const k of ['window', 'aisle'] as const) this.wear(this.glass[k], toGeometry(this.bay!.glass[k]))
    this.dress(); this.lines(); this.castSun(); this.invalidate(4)
  }
  get fallen() { return !!this.crash }

  // ---- Frames ------------------------------------------------------------------------------------
  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now
    if (this.suspended || !this.bay) return
    if (this.view === 'walk') this.stride(dt); else if (this.square) this.drawOrbit.update(); else this.orbit.update()
    if (this.crash) {
      this.crash.t += dt
      if (this.crash.t < 9) { fall.time.value = this.crash.t; this.sun.shadow.needsUpdate = true; this.move() }
    }
    if (this.view === 'wire' && this.wiresStale) { this.wiresStale = false; this.rewire(this.bay.stone) }
    // Never let frames queue up behind the graphics card: that is felt as lag.
    if (this.pace.waiting > 1) return
    const scale = this.pace.scale(performance.now()), ratio = this.sharp * scale
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 1e-3) { this.renderer.setPixelRatio(ratio); this.invalidate() }
    const baking = !!this.bake
    this.gather()
    if (this.dirty <= 0 && now > this.busy) return
    this.dirty--
    this.draw()
    this.pace.time((this.renderer.backend as unknown as { device: GPUDevice }).device.queue, baking)
  }

  draw() {
    const shadow = this.sun.shadow as N
    if (!isDrawing(this.view) && this.view !== 'wire' && !shadow.map) { this.renderer.render(this.scene, this.persp); if (!shadow.map) return this.invalidate(2) }
    this.pipeline().render()
  }

  private pipeline() {
    const kind = isDrawing(this.view) ? 'drawing' : this.view === 'wire' ? (this.square ? 'wire flat' : 'wire') : this.view === 'walk' ? 'walk' : 'model'
    let p = this.pipes.get(kind)
    if (!p) { p = new THREE.RenderPipeline(this.renderer); p.outputColorTransform = false; p.outputNode = this.compose(kind); this.pipes.set(kind, p) }
    return p
  }

  private compose(kind: string): N {
    const cam = kind === 'drawing' || kind === 'wire flat' ? this.ortho : this.persp, plain = (c: N) => renderOutput(c, THREE.NoToneMapping, THREE.SRGBColorSpace)
    const over = (base: N) => { const o = pass(this.overlay, cam, { samples: 4 }).getTextureNode(); return vec4(mix(base.rgb, plain(vec4(o.rgb.div(o.a.max(0.001)), 1)).rgb, o.a), 1) }
    const beauty = pass(this.scene, cam)
    if (kind.startsWith('wire')) {
      this.scene.backgroundNode = null
      const c = pass(this.wires as unknown as THREE.Scene, cam, { samples: 4 }).getTextureNode()
      return over(vec4(plain(vec4(vec3(0.004, 0.008, 0.016).add(c.rgb), 1)).rgb, 1))
    }
    if (kind === 'drawing') return over(this.ink(beauty, this.ortho))
    beauty.setMRT(mrt({ output, normal: vec4(normalView.mul(0.5).add(0.5), 1) }))
    const color = beauty.getTextureNode('output'), depth = beauty.getTextureNode('depth'), normal = beauty.getTextureNode('normal')
    const occ = ao(depth, (TSL as N).sample((uv: N) => normal.sample(uv).rgb.mul(2).sub(1).normalize()), cam) as N
    occ.resolutionScale = 0.5; occ.radius.value = 1.1; occ.scale.value = 1.15
    let c: N = color.rgb.mul(mix(float(1), occ.getTextureNode().r, kind === 'walk' ? 0.8 : 0.7))
    if (kind === 'walk') {
      const air = gaussianBlur(rtt(this.beams(depth, cam), null, null, { resolutionScale: 0.25, type: THREE.HalfFloatType } as never), vec2(1), 2) as N
      c = c.add(air.rgb)
    }
    const glow = bloom(vec4(c, 1), kind === 'walk' ? 0.32 : 0.06, 0.75, 0.55) as N
    const out = fxaa(renderOutput(vec4(c.add(glow.rgb).mul(this.exposure), 1), THREE.AgXToneMapping, THREE.SRGBColorSpace)) as N
    // A little more depth than the neutral film gives.
    const graded = Fn(() => { const v = out.rgb.toVar(), l = dot(v, vec3(0.2126, 0.7152, 0.0722)); return mix(vec3(l), v, 1.16).sub(0.5).mul(kind === 'walk' ? 1.12 : 1.24).add(0.5).clamp(0, 1) })()
    return over(vec4(graded, 1))
  }

  /** Sunlight caught by dust, coloured by the glass it came through. */
  private beams(depth: N, cam: THREE.Camera): N {
    const inv = uniform((cam as THREE.PerspectiveCamera).projectionMatrixInverse), world = uniform(cam.matrixWorld), sm = uniform(this.sun.shadow.matrix), shadow = texture((this.sun.shadow.map as N).depthTexture)
    const G = this.materials.glass
    return Fn(() => {
      const uv = screenUV, vp = getViewPosition(uv, depth.sample(uv).r, inv), end = world.mul(vec4(vp, 1)).xyz, eye = world.mul(vec4(0, 0, 0, 1)).xyz
      const ray = end.sub(eye).toConst(), len = min(ray.length(), 70).toConst(), dir = ray.normalize().toConst(), sum = vec3(0).toVar(), steps = 16
      const jitter = interleavedGradientNoise(screenCoordinate)
      Loop(steps, ({ i }: { i: N }) => {
        const p = eye.add(dir.mul(len.mul(float(i).add(jitter).div(steps)))).toConst(), h = sm.mul(vec4(p, 1)), s = h.xyz.div(h.w).toConst()
        const open = shadow.sample(vec2(s.x, s.y.oneMinus())).compare(s.z).r
        If(open.greaterThan(0), () => { sum.addAssign(G.tint(p, 2.5).mul(open)) })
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
