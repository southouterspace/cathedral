import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import { buildBay, type Bay, type Part, type Piece } from '../build/bay'
import type { BayDesign } from '../model/params'
import type { Analysis, PartId } from '../structure/analyse'
import { fall, Materials, STATUS_COLOR } from './materials'
import { disposeGroup, geometryLines, ribLines, thrustLines } from './overlay'
import { falls, shatter } from './shatter'
import { daylight, skyTexture, sunDirection, type SkyTime } from './sun'
import { windowTexture } from './glass'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { Fn, If, Loop, texture, uniform, pass, mrt, output, normalView, screenUV, screenCoordinate, screenSize, interleavedGradientNoise, getViewPosition, vec2, vec3, vec4, float, mix, dot, max, min, smoothstep, renderOutput, rtt } = TSL as unknown as Record<string, N>

export type View = 'walk' | 'model' | 'section' | 'elevation' | 'plan' | 'wire'
export const isDrawing = (v: View) => v === 'section' || v === 'elevation' || v === 'plan'

interface Body { mesh: THREE.Mesh; piece: Piece; bay: number }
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
  bay?: Bay
  onPick?: (p: Part | null) => void
  onLock?: (locked: boolean) => void
  onLight?: (progress: number) => void
  /** Set while the still renderer owns the canvas. */
  suspended = false

  private host: HTMLElement
  private group = new THREE.Group()
  private wires = new THREE.Group()
  /** The same building without its carving, for gathering bounced light quickly. */
  private plain = new THREE.Group()
  private ground: THREE.Mesh
  private bodies: Body[] = []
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
  private crash: { t: number; cause: PartId } | null = null
  private exposure = uniform(1) as N
  private haze = uniform(0.03) as N
  private showForces = true; private showGeometry = true
  private framed = new Set<View>()
  private framedH = 1
  private wiresStale = true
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
    r.setPixelRatio(size?.pixelRatio ?? Math.min(devicePixelRatio, 1.75))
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
    for (const c of [this.orbit, this.drawOrbit]) c.addEventListener('change', () => this.invalidate())
    this.listen(r.domElement)
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.host)
    this.resize()
    this.setTime(this.time)
    r.setAnimationLoop(t => this.frame(t))
  }

  dispose() {
    this.observer?.disconnect(); this.renderer?.setAnimationLoop(null); this.renderer?.dispose(); this.renderer?.domElement.remove()
  }
  /** Asks for more frames. Large changes keep drawing for a while, because new materials arrive when they have compiled. */
  invalidate(n = 2) { this.dirty = Math.max(this.dirty, n); if (n > 2) this.busy = performance.now() + 2500 }
  private busy = 0

  // ---- Building ----------------------------------------------------------------------------------
  setDesign(d: BayDesign) {
    const old = this.bay
    this.design = d
    this.bay = buildBay(d)
    this.windows(old)
    this.assemble()
    if (old) for (const p of [...old.frame, ...old.panel, ...old.centre, ...old.end]) p.geometry.dispose()
    if (this.crash) this.reset()
    // A building that has grown or shrunk a good deal is stepped back from, or drawn nearer to.
    if (Math.abs(this.bay.dims.H / this.framedH - 1) > 0.15) { this.framed.clear(); if (this.view !== 'walk') this.home() }
  }

  private glassKey = ''
  private windows(old?: Bay) {
    const b = this.bay!, G = this.materials.glass, key = JSON.stringify([this.design.glass, b.window.half, b.window.lancets, b.aisleWindow.lancets, b.endWindow.lancets])
    G.setWindows(b.dims, b.window, b.aisleWindow, b.endWindow, this.bays)
    if (key === this.glassKey && old) return
    this.glassKey = key
    for (const [node, plan, seed] of [[G.highTex, b.window, 3], [G.lowTex, b.aisleWindow, 8], [G.endTex, b.endWindow, 5]] as const) {
      const before = node.value; node.value = windowTexture(plan, this.design.glass, seed)
      if (before !== G.blank) setTimeout(() => before.dispose(), 500)
    }
  }

  setBays(n: number) { if (n === this.bays) return; this.bays = n; if (this.bay) { this.windows(this.bay); this.assemble(); this.framed.delete('model') } }
  get bayCount() { return this.bays }

  private assemble() {
    const b = this.bay!, L = b.dims.L, n = this.bays
    this.group.clear(); this.bodies = []
    const put = (pieces: Piece[], z: number, turn: number, bay: number, x = 0) => {
      for (const piece of pieces) {
        const mesh = new THREE.Mesh(piece.geometry)
        mesh.position.set(x, 0, z); mesh.rotation.y = turn; mesh.userData.part = piece.finish === 'glass' ? 'window' : piece.part
        mesh.castShadow = piece.finish !== 'glass'; mesh.receiveShadow = piece.finish !== 'glass'
        this.group.add(mesh); this.bodies.push({ mesh, piece, bay })
      }
    }
    for (let i = 0; i <= n; i++) for (const t of [0, Math.PI]) put(b.frame, (i - n / 2) * L, t, i - n / 2)
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * L
      for (const t of [0, Math.PI]) put(b.panel, z, t, i - (n - 1) / 2)
      put(b.centre, z, 0, i - (n - 1) / 2)
    }
    if (n > 1) { put(b.end, (-n / 2) * L, Math.PI / 2, -99); put(b.end, (n / 2) * L, -Math.PI / 2, 99) }
    this.group.updateMatrixWorld(true)
    this.dress(); this.lines()
    this.wiresStale = true
    for (const c of [...this.plain.children]) { (c as THREE.Mesh).geometry.dispose(); c.removeFromParent() }
    this.castSun(); this.relight(500)
    if (!this.framed.has(this.view)) this.home()
    this.invalidate(4)
  }

  /** Gives every stone the material that suits the current view. */
  private dress() {
    const drawing = isDrawing(this.view), wire = this.view === 'wire'
    for (const { mesh, piece, bay } of this.bodies) {
      const look = this.materials.look(this.design, piece.part, piece.finish)
      mesh.material = drawing ? this.materials.draw(piece.part, piece.finish) : look.live
      mesh.visible = wire ? false : Math.abs(bay) < 99 || this.view === 'walk'
    }
    this.ground.visible = this.view === 'model' || this.view === 'walk'
    this.wires.visible = wire
  }

  setAnalysis(a: Analysis) { this.analysis = a; this.lines(); this.paint(); this.invalidate() }
  select(p: Part | null) { this.selected = p; this.paint(); this.invalidate() }
  setOverlays(o: { forces: boolean; geometry: boolean }) { this.showForces = o.forces; this.showGeometry = o.geometry; this.lines(); this.paint(); this.invalidate() }

  private paint() {
    const worst = new Map<Part, 'risk' | 'fails'>(), under: Record<PartId, Part> = { vault: 'vault', flyer: 'flyer', buttress: 'buttress', pier: 'pier', wall: 'wall', ground: 'floor' }
    if (this.showForces) for (const c of this.analysis?.checks ?? []) if (c.status !== 'stands' && worst.get(under[c.part]) !== 'fails') worst.set(under[c.part], c.status)
    for (const p of ['pier', 'arcade', 'triforium', 'window', 'wall', 'vault', 'flyer', 'buttress', 'roof', 'floor', 'aisle'] as Part[]) {
      const m = this.materials.mark(p), s = worst.get(p), on = p === this.selected
      m.color.value.set(on ? '#5aa9ff' : s ? STATUS_COLOR[s] : '#ffffff')
      m.amount.value = this.view === 'walk' ? 0 : on ? 0.55 : s ? (isDrawing(this.view) ? 0.6 : 0.5) : 0
    }
  }

  private lines() {
    for (const c of [...this.overlay.children]) disposeGroup(c)
    if (!this.bay || this.view === 'walk' || this.crash) return
    const g = this.bay.dims, plan = this.view === 'plan', z = this.view === 'section' ? 0.2 : this.view === 'elevation' ? 0 : ((this.bays / 2) * g.L + 0.05)
    if (this.showGeometry && this.view !== 'elevation') this.overlay.add(geometryLines(this.design, g, plan ? 'plan' : this.view === 'section' ? 'section' : 'other', z))
    if (plan) this.overlay.add(ribLines(g))
    if (this.showForces && this.analysis && !plan && this.view !== 'elevation') this.overlay.add(thrustLines(this.analysis, z, this.view === 'section' ? 3.2 : 2.6))
  }

  private rewire() {
    this.wiresStale = false
    for (const c of [...this.wires.children]) c.removeFromParent()
    const edges = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
    for (const { mesh, piece, bay } of this.bodies) {
      if (Math.abs(bay) >= 99 || piece.finish === 'glass') continue
      let e = edges.get(piece.geometry)
      if (!e) edges.set(piece.geometry, (e = new THREE.EdgesGeometry(piece.geometry, 20)))
      const m = this.materials.mark(piece.part), mat = new THREE.LineBasicNodeMaterial({ transparent: true, opacity: 0.16, depthWrite: false }) as N
      mat.colorNode = mix(vec3(0.42, 0.6, 0.85), m.color, m.amount.mul(1.6).min(1))
      const l = new THREE.LineSegments(e, mat); l.position.copy(mesh.position); l.rotation.copy(mesh.rotation); this.wires.add(l)
    }
  }

  // ---- Light -------------------------------------------------------------------------------------
  setTime(t: SkyTime) {
    this.time = t
    const dir = sunDirection(t), L = daylight(dir), G = this.materials.glass
    G.sun.value.copy(dir); G.sunColor.value.copy(L.sun).multiplyScalar(9 * L.power); G.sky.value = L.level
    this.sun.visible = L.power > 0.001
    const old = this.scene.background as THREE.Texture | null, tex = skyTexture(dir)
    this.scene.background = tex; this.scene.environment = tex
    if (old) setTimeout(() => old.dispose(), 1000)
    this.castSun(); this.relight(120); this.mood(); this.invalidate(4)
  }

  private mood() {
    const inside = this.view === 'walk'
    this.scene.environmentIntensity = inside ? 0 : 0.62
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
    if (this.view !== 'walk' || !this.bay || this.crash || this.lit) return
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
    if (!this.plain.children.length) this.simplify()
    const res = this.grid!.resolution, total = res.x * res.y * res.z, step = Math.min(this.bakeStep, total - this.bake.at)
    this.plain.visible = true; this.group.visible = false; this.materials.glass.gathering.value = 1
    this.grid!.bake(this.renderer, this.scene, { cubemapSize: 16, near: 0.1, far: 200, start: this.bake.at, count: step, pass: this.bake.pass })
    this.plain.visible = false; this.group.visible = true; this.materials.glass.gathering.value = 0
    this.sun.shadow.needsUpdate = true
    this.bake.at += step
    if (this.bake.at >= total) { this.bake = { pass: this.bake.pass + 1, at: 0 }; if (this.bake.pass > 2) { this.bake = null; this.lit = true } }
    this.onLight?.(this.lit ? 1 : (this.bake!.pass * total + this.bake!.at) / (3 * total))
    this.invalidate()
  }
  bakeStep = 36
  /** Pixels by which the middle of the free space lies left of the middle of the window. */
  aside = 50

  private simplify() {
    const sets = new Map<THREE.Material, THREE.BufferGeometry[]>(), g = this.bay!.dims, d = this.design
    for (const { mesh, piece } of this.bodies) {
      if (piece.finish === 'dressed' || piece.part === 'buttress' || piece.part === 'flyer') continue
      const m = this.materials.look(d, piece.part, piece.finish).live
      if (!sets.has(m)) sets.set(m, [])
      sets.get(m)!.push(piece.geometry.clone().applyMatrix4(mesh.matrixWorld))
    }
    const core = this.materials.look(d, 'pier', 'dressed').live, piers: THREE.BufferGeometry[] = []
    for (let i = 0; i <= this.bays; i++) for (const q of [1, -1]) piers.push(new THREE.CylinderGeometry(g.D * 0.55, g.D * 0.55, g.capital, 10, 1, true).translate(q * g.a, g.capital / 2, (i - this.bays / 2) * g.L))
    sets.set(core, [...(sets.get(core) ?? []), ...piers])
    for (const [m, list] of sets) {
      const mesh = new THREE.Mesh(mergeGeometries(list), m); list.forEach(x => x.dispose())
      mesh.castShadow = mesh.receiveShadow = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial && !(m as unknown as { isMeshBasicNodeMaterial?: boolean }).isMeshBasicNodeMaterial
      this.plain.add(mesh)
    }
  }

  // ---- Views -------------------------------------------------------------------------------------
  setView(v: View) {
    const was = this.view; this.view = v
    if (was === 'walk' && v !== 'walk') document.exitPointerLock?.()
    this.orbit.enabled = v === 'model' || v === 'wire'; this.drawOrbit.enabled = isDrawing(v)
    this.persp.fov = v === 'walk' ? 68 : 42
    this.mood()
    if (this.bay) { this.dress(); this.lines(); this.paint(); this.aim(); this.castSun() }
    if (v === 'walk') { this.persp.position.copy(this.pos); this.look(); if (!this.lit) this.relight(0) }
    else if (!this.framed.has(v) || was === 'walk' || isDrawing(v)) this.home()
    this.resize(); this.invalidate(4)
  }

  /** Points the cutting plane for the drawings. */
  private aim() {
    const g = this.bay!.dims, M = this.materials
    M.slab.value.set(0, 0, 1, 1e6)
    if (this.view === 'section') { const z = this.bays % 2 ? 0 : g.L / 2; M.cut.value.set(0, 0, -1, -z - 0.001); M.slab.value.set(0, 0, -1, -z + g.L * 0.75) }
    else if (this.view === 'elevation') { M.cut.value.set(1, 0, 0, 0.001) }
    else if (this.view === 'plan') M.cut.value.set(0, -1, 0, -Math.min(4.2, g.capital * 0.6))
    else M.cut.value.set(0, 0, 1, -1e6)
  }

  home() {
    if (!this.bay) return
    const g = this.bay.dims, c = this.ortho, w = g.outer + g.bd
    this.framed.add(this.view); this.framedH = this.bay!.dims.H
    if (this.view === 'walk') { this.pos.set(0, EYE, (this.bays * g.L) / 2 - 2.2); this.yaw = 0; this.pitch = 0.2; this.persp.position.copy(this.pos); this.look(); return }
    if (!isDrawing(this.view)) {
      const h = g.wallTop + g.roofRise
      this.orbit.target.set(0, h * 0.46, 0)
      this.persp.position.set(w * 1.3 + this.bays * 1.5, h * 0.62, (this.bays * g.L) / 2 + h * 1.55); this.orbit.update(); return
    }
    const h = g.wallTop + g.roofRise, half = this.view === 'plan' ? g.L * 0.75 : h / 2, wide = this.view === 'elevation' ? (this.bays * g.L) / 2 : w
    const t = new THREE.Vector3(0, this.view === 'plan' ? 0 : h / 2, 0)
    c.up.set(0, this.view === 'plan' ? 0 : 1, this.view === 'plan' ? -1 : 0)
    c.position.copy(t).add(this.view === 'section' ? new THREE.Vector3(0, 0, 200) : this.view === 'elevation' ? new THREE.Vector3(-200, 0, 0) : new THREE.Vector3(0, 200, 0))
    this.drawOrbit.dispose()
    this.drawOrbit = Object.assign(new OrbitControls(c, this.renderer.domElement), { enableRotate: false, screenSpacePanning: true })
    this.drawOrbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    this.drawOrbit.addEventListener('change', () => this.invalidate())
    this.drawOrbit.target.copy(t)
    const { clientWidth: W, clientHeight: H } = this.host
    // Leave room for the panels at either side.
    const free = Math.max(0.35, 1 - 640 / W)
    c.zoom = Math.min((H * 0.8) / (half * 2), (W * free) / (wide * 2)) * ((this.ortho.top * 2) / H)
    const aside = (this.aside * ((this.ortho.top * 2) / c.zoom)) / H, right = this.view === 'elevation' ? new THREE.Vector3(0, 0, aside) : new THREE.Vector3(aside, 0, 0)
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
  stones() { return this.bodies.filter(b => b.mesh.visible) }

  get camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera { return isDrawing(this.view) ? this.ortho : this.persp }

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
  private look() { this.persp.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.persp.updateMatrixWorld(); this.invalidate() }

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
    this.persp.position.copy(p); this.invalidate()
  }

  private pick(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(), cut = this.materials.cut.value as THREE.Vector4, slab = this.materials.slab.value as THREE.Vector4
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera)
    const side = (v: THREE.Vector4, p: THREE.Vector3) => v.x * p.x + v.y * p.y + v.z * p.z
    const drawing = isDrawing(this.view), meshes = this.bodies.filter(b => Math.abs(b.bay) < 99).map(b => b.mesh)
    const seen = meshes.map(m => m.visible); meshes.forEach(m => { m.visible = true })
    if (drawing) for (const m of meshes) (m.material as THREE.Material).side = THREE.DoubleSide
    const hit = ray.intersectObjects(meshes, false).find(h => !drawing || (side(cut, h.point) > cut.w && side(slab, h.point) < slab.w))
    meshes.forEach((m, i) => { m.visible = seen[i] })
    this.onPick?.((hit?.object.userData.part as Part) ?? null)
  }

  // ---- Collapse ----------------------------------------------------------------------------------
  collapse(cause: PartId) {
    if (!this.bay) return
    if (isDrawing(this.view) || this.view === 'wire') this.setView('model')
    this.crash = { t: 0, cause }
    const cut = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
    for (const b of this.bodies) {
      const at = falls(cause, b.piece.part)
      if (at === undefined || Math.abs(b.bay) >= 99) continue
      let g = cut.get(b.piece.geometry)
      if (!g) cut.set(b.piece.geometry, (g = shatter(b.piece.geometry, at, b.piece.finish !== 'glass' && b.piece.finish !== 'lead')))
      b.mesh.geometry = g; b.mesh.material = this.materials.look(this.design, b.piece.part, b.piece.finish).collapse
      b.mesh.frustumCulled = false
    }
    fall.time.value = 0; this.lines()
  }
  reset() {
    if (!this.crash) return
    this.crash = null; fall.time.value = 0
    const cut = new Set<THREE.BufferGeometry>()
    for (const b of this.bodies) if (b.mesh.geometry !== b.piece.geometry) { cut.add(b.mesh.geometry); b.mesh.geometry = b.piece.geometry }
    cut.forEach(g => g.dispose())
    this.dress(); this.lines(); this.castSun(); this.invalidate(4)
  }
  get fallen() { return !!this.crash }

  // ---- Frames ------------------------------------------------------------------------------------
  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now
    if (this.suspended || !this.bay) return
    if (this.view === 'walk') this.stride(dt); else if (isDrawing(this.view)) this.drawOrbit.update(); else this.orbit.update()
    if (this.crash) {
      this.crash.t += dt
      if (this.crash.t < 9) { fall.time.value = this.crash.t; this.sun.shadow.needsUpdate = true; this.invalidate() }
    }
    if (this.view === 'wire' && this.wiresStale) this.rewire()
    this.gather()
    if (this.dirty <= 0 && now > this.busy) return
    this.dirty--
    this.draw()
  }

  draw() {
    const shadow = this.sun.shadow as N
    if (!isDrawing(this.view) && this.view !== 'wire' && !shadow.map) { this.renderer.render(this.scene, this.persp); if (!shadow.map) return this.invalidate(2) }
    this.pipeline().render()
  }

  private pipeline() {
    const kind = isDrawing(this.view) ? 'drawing' : this.view === 'wire' ? 'wire' : this.view === 'walk' ? 'walk' : 'model'
    let p = this.pipes.get(kind)
    if (!p) { p = new THREE.RenderPipeline(this.renderer); p.outputColorTransform = false; p.outputNode = this.compose(kind); this.pipes.set(kind, p) }
    return p
  }

  private compose(kind: string): N {
    const cam = kind === 'drawing' ? this.ortho : this.persp, plain = (c: N) => renderOutput(c, THREE.NoToneMapping, THREE.SRGBColorSpace)
    const over = (base: N) => { const o = pass(this.overlay, cam, { samples: 4 }).getTextureNode(); return vec4(mix(base.rgb, plain(vec4(o.rgb.div(o.a.max(0.001)), 1)).rgb, o.a), 1) }
    const beauty = pass(this.scene, cam)
    if (kind === 'wire') {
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
      const air = gaussianBlur(rtt(this.beams(depth, cam), null, null, { resolutionScale: 0.5, type: THREE.HalfFloatType } as never), vec2(1), 3) as N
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
      const ray = end.sub(eye).toConst(), len = min(ray.length(), 70).toConst(), dir = ray.normalize().toConst(), sum = vec3(0).toVar(), steps = 22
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
