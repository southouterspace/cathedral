import * as THREE from 'three/webgpu'
import * as TSL from 'three/tsl'
import { OIDNDenoiser, WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu'
// @ts-expect-error internal, untyped
import { lightRecordStruct } from 'three-gpu-pathtracer/src/webgpu/nodes/structs.wgsl.js'
import { wgslTagFn } from 'three-mesh-bvh/webgpu'
import { GenerateMeshBVHWorker } from 'three-mesh-bvh/worker'
import type { Viewer } from './viewer'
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
  const info = (tracer as N)._lightsInfo, sample = info.sampleLight
  const pane = (node: N) => { const t = texture(node.value); return { t, s: sampler(t) } }
  const hi = pane(g.highTex), lo = pane(g.lowTex), en = pane(g.endTex)
  const u = { sun: uniform(g.sun.value.clone()), hi: uniform(g.high.value.clone()), lo: uniform(g.low.value.clone()), en: uniform(g.end.value.clone()), bay: uniform(g.bay.value.clone()) }
  const tag = wgslTagFn as unknown as (s: TemplateStringsArray, ...a: N[]) => N
  const through = (name: string, p: { t: N; s: N }, axis: 'x' | 'z', win: N) => tag`
    fn ${name}( p: vec3f ) -> vec3f {
      let s = ${u.sun}; let win = ${win}; let bay = ${u.bay};
      let side = sign( s.${axis} );
      let t = ( side * win.w - p.${axis} ) / ( max( abs( s.${axis} ), 1e-4 ) * side );
      if ( t < 0.02 ) { return vec3f( 1.0 ); }
      let h = p + s * t;
      let along = ${axis === 'x' ? '( fract( ( h.z - bay.y ) / bay.x + 0.5 ) - 0.5 ) * bay.x * side' : 'h.x'};
      let uv = vec2f( ( along + win.x ) / ( win.x * 2.0 ), ( h.y - win.y ) / win.z );
      if ( any( uv < vec2f( 0.0 ) ) || any( uv > vec2f( 1.0 ) ) || ( ${axis === 'x' ? 'abs( h.z ) > bay.w' : 'bay.z < 0.5'} ) ) { return vec3f( 1.0 ); }
      let lod = log2( max( 1.0, t * 0.012 / ( win.x * 2.0 / 512.0 ) ) );
      let c = textureSampleLevel( ${p.t}, ${p.s}, uv, lod ).rgb;
      return mix( c, vec3f( dot( c, vec3f( 0.2126, 0.7152, 0.0722 ) ) ), 0.25 ) * 0.95 + 0.012;
    }`
  const a = through('stainHigh', hi, 'x', u.hi), b = through('stainLow', lo, 'x', u.lo), c = through('stainEnd', en, 'z', u.en)
  info.sampleLight = tag`
    fn sampleStainedLight( position: vec3f, random: vec4f ) -> ${lightRecordStruct} {
      var rec = ${sample}( position, random );
      if ( rec.lightType == 3 ) { rec.emission *= ${a}( position ) * ${b}( position ) * ${c}( position ); }
      return rec;
    }`
}

/**
 * Light that has bounced between red and blue panes leaves the stone deep rose. A photographer sets the camera's white
 * balance against it, and so does this, in part.
 */
const BALANCE = new THREE.Color(0.76, 1.2, 0.94)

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
    const { v, tracer, scene } = this, inside = v.view === 'walk', G = v.materials.glass
    v.suspended = true
    v.renderer.toneMapping = THREE.AgXToneMapping; v.renderer.toneMappingExposure = v.exposureNow * 1.05
    const panes = new Map<THREE.Texture, THREE.MeshStandardMaterial>()
    for (const { matrix, piece } of v.stones()) {
      let material = await v.materials.still(v.currentDesign, piece.part, piece.finish)
      if (this.stopped) return
      if (piece.finish === 'glass' && inside) {
        const map = v.materials.paneMap(piece.part)
        if (!panes.has(map)) { const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: BALANCE, emissiveMap: map, emissiveIntensity: 1.7 * G.sky.value }); panes.set(map, m); this.own.push(m) }
        material = panes.get(map)!
      }
      const m = new THREE.Mesh(piece.geometry, material)
      m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.matrixWorld.copy(matrix)
      ;(m as N).visibleToShadowRays = piece.finish !== 'glass'
      scene.add(m)
    }
    if (!inside) {
      const soil = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2).translate(0, -0.04, 0), new THREE.MeshStandardMaterial({ color: '#8b8a6c', roughness: 1 }))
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
