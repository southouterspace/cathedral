import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { OIDNDenoiser, WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu'
// @ts-expect-error internal, untyped
import { lightRecordStruct } from 'three-gpu-pathtracer/src/webgpu/nodes/structs.wgsl.js'
import { wgslTagFn } from 'three-mesh-bvh/webgpu'
import { GenerateMeshBVHWorker } from 'three-mesh-bvh/worker'
import { nearLamps } from './company'
import type { Viewer } from './viewer'
import { electric } from '../lighting/light'
import { isHung, isOutside } from '../lighting/design'
import { intensity, peak, tint } from '../lighting/photometry'
import type { GlassLight } from './materials'

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any
const { uniform, texture, sampler } = TSL as unknown as Record<string, N>

export interface StillState { stage: 'building' | 'compiling' | 'rendering' | 'denoising' | 'done' | 'failed'; progress: number; samples: number }

/**
 * The tracer lets light through glass but not its colour. This wraps its light sampler so that the sun reaches each
 * point tinted by the pane it crossed, with the same windows the live view uses. It leans on internals of the pinned
 * tracer version, so check a still when upgrading it.
 */
function stain(tracer: WebGPUPathTracer, g: GlassLight) {
  const info = (tracer as N)._lightsInfo, sample = info.sampleLight, m = g.stain.maps
  const c = texture(m.colour), s = sampler(c), r = texture(m.range), u = { sun: uniform(m.matrix.clone()), scale: uniform(m.scale.clone()) }
  const tag = wgslTagFn as unknown as (s: TemplateStringsArray, ...a: N[]) => N
  const through = tag`
    fn stainAt( p: vec3f ) -> vec3f {
      let h = ${u.sun} * vec4f( p, 1.0 ); let q = h.xyz / h.w; let at = vec2f( q.x, 1.0 - q.y );
      if ( any( at < vec2f( 0.0 ) ) || any( at > vec2f( 1.0 ) ) ) { return vec3f( 1.0 ); }
      let size = vec2f( textureDimensions( ${r} ) );
      let d = textureLoad( ${r}, vec2i( min( at * size, size - 1.0 ) ), 0 ).r;
      if ( d <= 0.0 || d >= q.z - 0.0004 ) { return vec3f( 1.0 ); }
      let lod = log2( max( 1.0, ( q.z - d ) * ${u.scale}.x * 0.0093 / ${u.scale}.y ) ) + 1.0;
      let c = textureSampleLevel( ${c}, ${s}, at, lod );
      return c.rgb / max( c.a, 0.04 ) * 0.95 + 0.012;
    }`
  info.sampleLight = tag`
    fn sampleStainedLight( position: vec3f, random: vec4f ) -> ${lightRecordStruct} {
      var rec = ${sample}( position, random );
      if ( rec.lightType == 3 ) { rec.emission *= ${through}( position ); }
      return rec;
    }`
}

/**
 * Light that has bounced between red and blue panes leaves the stone deep rose. A photographer sets the camera's white
 * balance against it, and so does this, in part.
 */
const BALANCE = new THREE.Color(0.76, 1.2, 0.94)

/** The fittings that do most for this picture, on the eye's own side of the walls. The tracer picks one light at a time, so each one more brings noise. */
const MOST_LIGHTS = 200
function electricLights(v: Viewer): (THREE.SpotLight | THREE.PointLight)[] {
  const eye = v.persp.position, look = v.persp.getWorldDirection(new THREE.Vector3()), at = new THREE.Vector3(), unit = electric?.unit.value ?? 0
  return v.burning().filter(({ l }) => isOutside(l.station) !== v.inChurch).map(({ l, v: share }) => { at.set(...l.at).addScaledVector(new THREE.Vector3(...l.aim), 6).sub(eye); const far = Math.max(8, at.length()); return { l, share, worth: (l.lumens * share * (at.dot(look) > -6 ? 1 : 0.1)) / far } }).sort((a, b) => b.worth - a.worth).slice(0, MOST_LIGHTS).map(({ l, share }) => {
    const c = new THREE.Color(...tint(l.kelvin)), cd = ((l.lumens * share) / 1000) * unit
    if (isHung(l.fixture) || l.fixture === 'bollard') { const p = new THREE.PointLight(c, (1000 / (4 * Math.PI)) * cd, 0, 2); p.position.set(...l.at); return p }
    // The cone holds the same greatest strength, and fades from half its beam to where the beam has all but ended.
    const top = peak(l.web); let edge = 0.05; while (edge < l.web.reach && intensity(l.web, edge, Math.PI / 2) > top * 0.06) edge += 0.02
    const s = new THREE.SpotLight(c, top * cd, 0, Math.min(1.5, edge), 0.85, 2); s.position.set(...l.at); s.target.position.set(...l.at).addScaledVector(new THREE.Vector3(...l.aim), 5); return s
  })
}

export class Still {
  private tracer: WebGPUPathTracer
  private raf = 0
  private stopped = false
  private v: Viewer
  private scene = new THREE.Scene()
  private own: { dispose(): void }[] = []
  private saved: { toneMapping: THREE.ToneMapping; exposure: number }
  onState?: (s: StillState) => void

  constructor(v: Viewer) {
    this.v = v
    this.saved = { toneMapping: v.renderer.toneMapping, exposure: v.renderer.toneMappingExposure }
    this.tracer = new WebGPUPathTracer(v.renderer)
  }

  async start(samples: number, denoise: boolean) {
    const { v, tracer, scene } = this, inside = v.inChurch, G = v.materials.glass, w = electric?.within.value, shining = !inside && !!w && Math.max(w.r, w.g, w.b) > G.sky.value * 0.2
    v.suspended = true
    v.renderer.toneMapping = THREE.AgXToneMapping; v.renderer.toneMappingExposure = v.exposureNow * 1.05
    const panes = new Map<number, THREE.MeshStandardMaterial>()
    for (const { matrix, piece, pick } of v.stones()) {
      let material = await v.materials.still(v.currentDesign, piece.part, piece.finish)
      if (this.stopped) return
      if (piece.finish === 'glass' && (inside || shining)) {
        const layer = v.layer(piece.pane ?? 'window', (piece.turn ?? 0) + pick)
        if (!panes.has(layer)) { const map = G.picture(layer), m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: inside ? BALANCE : electric!.within.value, emissiveMap: map, emissiveIntensity: inside ? 1.7 * G.sky.value : 1 }); panes.set(layer, m); this.own.push(m, map) }
        material = panes.get(layer)!
      }
      const m = new THREE.Mesh(piece.geometry, material)
      m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.matrixWorld.copy(matrix)
      ;(m as N).visibleToShadowRays = piece.finish !== 'glass'
      scene.add(m)
    }
    for (const { matrix, geometry, material } of v.saints.still(v.persp.position)) { const m = new THREE.Mesh(geometry, material); m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.matrixWorld.copy(matrix); (m as N).visibleToShadowRays = true; scene.add(m); this.own.push(material) }
    await v.tiles?.layer.settled(); if (this.stopped) return
    for (const m of v.tiles?.layer.stills() ?? []) {
      const s = m.material as THREE.MeshStandardMaterial; this.own.push(s, ...[s.map, s.normalMap, s.roughnessMap].filter(t => !!t)); scene.add(m)
    }
    if (inside) for (const l of [...v.bay!.fitted.lamps.filter(l => !l.small).slice(0, 4), ...nearLamps(v.bay, v.persp.position)]) { const p = new THREE.PointLight('#ffb066', l.power * 26, 0, 2); p.position.set(l.x, l.y, l.z); scene.add(p) }
    // A lens shines as the live view draws it. It casts no light of its own: the lights below do that, so nothing is counted twice.
    for (const f of v.litFittings()) {
      const relief = electric!.relief.value as number, s = new THREE.MeshStandardMaterial(f.shines ? { color: 0, emissive: f.colour, emissiveIntensity: 1.2 * relief, side: THREE.DoubleSide } : { color: f.colour, roughness: f.metal ? 0.42 : 0.8, metalness: f.metal ? 0.55 : 0 }), b = new THREE.Mesh(f.geometry, s)
      b.matrixAutoUpdate = false; b.matrix.copy(f.matrix); b.matrixWorld.copy(f.matrix); (b as N).visibleToShadowRays = false; scene.add(b); this.own.push(s)
    }
    electricLights(v).forEach(l => scene.add(l, ...('target' in l ? [l.target] : [])))
    if (!inside) {
      const soil = new THREE.Mesh(v.earth() ?? new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2).translate(0, -0.04, 0), new THREE.MeshStandardMaterial({ color: '#8b8a6c', roughness: 1 }))
      this.own.push(soil.geometry, soil.material); scene.add(soil)
      scene.background = v.scene.background; scene.environment = v.scene.environment; scene.environmentIntensity = v.scene.environmentIntensity
    } else scene.background = new THREE.Color(0)
    const sun = new THREE.DirectionalLight(new THREE.Color().copy(G.sunColor.value).multiply(inside ? BALANCE : new THREE.Color(1, 1, 1)), 1)
    sun.position.copy(G.sun.value).multiplyScalar(100); scene.add(sun, sun.target)
    scene.updateMatrixWorld(true)
    tracer.maxBounces = 7; tracer.maxSamples = samples; tracer.renderDelay = 0; tracer.dynamicLowRes = false; tracer.clampIndirect = 12
    stain(tracer, G)
    tracer.setBVHWorker(GenerateMeshBVHWorker as never)
    if (denoise) {
      const { initUNetFromURL } = await import('oidn-webgpu')
      const d = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: `${import.meta.env.BASE_URL}oidn/rt_hdr_alb_nrm.tza` } as never)
      tracer.setDenoiser(d); this.own.push(d as never)
    }
    const T = tracer as unknown as THREE.EventDispatcher<{ progress: { stage: StillState['stage']; progress: number | null; samples?: { avg: number } }; complete: object }>
    let count = 0
    T.addEventListener('progress', e => { count = e.samples?.avg ?? count; this.onState?.({ stage: e.stage, progress: e.progress ?? 0, samples: Math.round(count) }) })
    T.addEventListener('complete', () => this.onState?.({ stage: 'done', progress: 1, samples }))
    this.onState?.({ stage: 'building', progress: 0, samples: 0 })
    if (this.stopped) return
    await tracer.setScene(scene, v.persp)
    // At most two passes wait on the graphics processor, so that Save and Back answer at once however slow it is.
    const queue = (v.renderer as N).backend.device.queue as GPUQueue
    let waiting = 0
    const tick = () => {
      if (this.stopped) return
      this.raf = requestAnimationFrame(tick)
      if (waiting > 1) return
      waiting++; tracer.renderSample()
      void queue.onSubmittedWorkDone().then(() => { waiting-- })
    }
    tick()
  }

  /** The canvas only holds its image until the frame ends, so it is drawn and read in one go. */
  png() { this.tracer.renderSample(); return new Promise<Blob | null>(r => this.v.renderer.domElement.toBlob(r, 'image/png')) }

  stop() {
    if (this.stopped) return
    this.stopped = true; cancelAnimationFrame(this.raf)
    this.tracer.dispose(); this.own.forEach(o => o.dispose())
    this.v.renderer.toneMapping = this.saved.toneMapping; this.v.renderer.toneMappingExposure = this.saved.exposure
    this.v.suspended = false; this.v.invalidate(4)
  }
}
