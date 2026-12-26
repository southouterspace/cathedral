import * as THREE from 'three/webgpu'
import { bake, type Hand } from './bake'
import type { Job, Made } from './compose'
import { designById, type Placement } from './library'
import { Room, slabMaterial, tesseraMaterial, type Look } from './material'
import { addSkin, unroll, type Flesh, type Skin, type Surface } from './skin'

const mm = (v: number) => Math.round(v * 1000) / 1000
interface Panel { key: string; mesh: THREE.Mesh; look?: Look; made?: Made }

/** Every mosaic in the building. Give it the surfaces and what was chosen for them; it lays the stones on a thread of its own. */
export class MosaicLayer {
  group = new THREE.Group()
  room = new Room()
  /** Called when newly laid mosaic is in place, so that a frame can be drawn. */
  onReady?: () => void
  /** Called when one could not be laid. */
  onError?: (e: Error) => void
  private worker?: Worker
  private n = 0
  private waiting = new Map<number, { yes: (m: Made) => void; no: (e: Error) => void }>()
  private made = new Map<string, Promise<Made>>()
  private panels = new Map<string, Panel>()
  private box = new THREE.Box3()
  private turn = 0
  private ended = false
  private base: string
  constructor(base = import.meta.env.BASE_URL) { this.base = new URL(base, location.href).href; this.group.name = 'mosaic' }

  /** True while stones are still being laid. */
  get busy() { return this.waiting.size > 0 }

  private lay(key: string, job: Job) {
    let p = this.made.get(key)
    if (!p) {
      if (!this.worker) {
        this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
        this.worker.onmessage = (e: MessageEvent<{ id: number; made?: Made; error?: string }>) => { const w = this.waiting.get(e.data.id); this.waiting.delete(e.data.id); if (e.data.made) w?.yes(e.data.made); else w?.no(new Error(e.data.error)) }
        this.worker.onerror = e => { for (const w of this.waiting.values()) w.no(new Error(e.message || 'mosaic worker')); this.waiting.clear() }
      }
      const id = ++this.n
      p = new Promise<Made>((yes, no) => { this.waiting.set(id, { yes, no }); this.worker!.postMessage({ id, job, base: this.base }) })
      p.catch(() => this.made.delete(key)); this.made.set(key, p)
    }
    return p
  }

  /**
   * Shows these choices on these surfaces. Safe on every change of a slider: it waits for a rest before laying, keeps what
   * has not changed, and leaves the old stones up until the new are ready.
   */
  set(surfaces: readonly Surface[], choices: readonly Placement[]) { const t = ++this.turn; clearTimeout(this.pause); this.pause = setTimeout(() => void this.show(surfaces, choices, t), choices.length && this.panels.size ? 180 : 0) }
  private pause?: ReturnType<typeof setTimeout>

  private async show(surfaces: readonly Surface[], choices: readonly Placement[], turn: number) {
    // Surfaces that will look the same are drawn as one mesh.
    const sets = new Map<string, { job: Job; look: string; list: { s: Surface; k: Skin }[] }>()
    this.box.makeEmpty()
    for (const s of surfaces) {
      // A choice for one surface outranks a choice for its group.
      const c = choices.find(c => c.surface === s.id) ?? choices.find(c => c.surface === s.group)
      for (let i = 0; i < s.pos.length; i += 3) this.box.expandByPoint(new THREE.Vector3(s.pos[i], s.pos[i + 1], s.pos[i + 2]))
      const d = c && designById(c.design); if (!c || !d) continue
      const k = unroll(s); if (k.w < 0.05 || k.h < 0.05) continue
      const { joint, tilt, ...laid } = c, round = (r: [number, number][]) => r.map(([x, y]): [number, number] => [mm(Math.round(x * 50) / 50), mm(Math.round(y * 50) / 50)])
      const job: Job = d.art.floor ? { art: d.art, w: 1, h: 1, outline: [], holes: [], choice: { ...laid, joint: 0, tilt: 0, surface: '', x: 0, y: 0 } } : { art: d.art, w: mm(Math.round(k.w * 50) / 50), h: mm(Math.round(k.h * 50) / 50), outline: round(k.outline), holes: k.holes.map(round), choice: { ...laid, joint: 0, tilt: 0, surface: '' } }
      const key = JSON.stringify(job), look = `${key}|${joint}|${tilt}`, set = sets.get(look) ?? { job, look, list: [] }
      set.list.push({ s, k }); sets.set(look, set)
    }
    await Promise.all([...sets.values()].map(async ({ job, look, list }) => {
      let made: Made
      try { made = await this.lay(JSON.stringify(job), job) } catch (e) { if (turn === this.turn) this.onError?.(e as Error); return }
      if (turn !== this.turn || this.ended) return
      const flesh: Flesh = { pos: [], nor: [], uv: [], idx: [] }; for (const { s, k } of list) addSkin(flesh, s, k)
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flesh.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(flesh.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(flesh.uv, 2)); g.setIndex(flesh.idx)
      const old = this.panels.get(look)
      if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; return }
      const c = list[0].s, choice = choices.find(x => x.surface === c.id) ?? choices.find(x => x.surface === c.group)!, hand: Hand = { joint: choice.joint, tilt: choice.tilt }
      const dress = made.kind === 'slabs' ? slabMaterial(made.slabs, this.room) : tesseraMaterial(made.laid, hand, this.room, false)
      const mesh = new THREE.Mesh(g, dress.mat); mesh.receiveShadow = true; mesh.userData = { hand, made }
      this.panels.set(look, { key: look, mesh, look: dress, made }); this.group.add(mesh)
      this.onReady?.()
    }))
    if (turn !== this.turn || this.ended) return
    for (const [k, p] of this.panels) if (!sets.has(k)) { p.mesh.removeFromParent(); p.mesh.geometry.dispose(); p.look?.dispose(); this.panels.delete(k) }
    const live = new Set([...sets.values()].map(s => JSON.stringify(s.job))); for (const k of this.made.keys()) if (!live.has(k) && this.made.size > 12) this.made.delete(k)
    this.onReady?.()
  }

  /** Takes the picture of the room that gold and glass reflect. Call it once the light has settled, or changed. */
  reflect(renderer: THREE.WebGPURenderer, scene: THREE.Scene, eye: THREE.Vector3) {
    if (!this.panels.size) return
    const was = this.group.visible; this.group.visible = false
    try { this.room.take(renderer, scene, eye, this.box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-20, 0, -50), new THREE.Vector3(20, 35, 50)) : this.box.clone()) } finally { this.group.visible = was }
  }

  /** The same mosaics with ordinary maps, for the renderer of stills. The caller disposes of them. */
  stills(size = 2048): THREE.Mesh[] {
    return [...this.panels.values()].map(({ mesh, made }) => {
      const flat = (d: Uint8ClampedArray | Uint8Array, w: number, h: number, srgb: boolean, x = 1, y = 1) => { const t = new THREE.DataTexture(new Uint8Array(d), w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.repeat.set(x, y); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }
      const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 })
      if (made!.kind === 'slabs') {
        const s = made!.slabs, rough = new Uint8Array(s.colour.length), colour = new Uint8Array(s.colour); for (let i = 0; i < rough.length; i += 4) { rough[i + 1] = colour[i + 3]; rough[i + 3] = colour[i + 3] = 255 }
        const x = 1 / s.width, y = 1 / s.height; mat.map = flat(colour, s.w, s.h, true, x, y); mat.normalMap = flat(s.normal, s.w, s.h, false, x, y); mat.roughnessMap = mat.metalnessMap = flat(rough, s.w, s.h, false, x, y)
      } else {
        const l = made!.laid, w = Math.min(size, Math.round((size * l.cols) / Math.max(l.cols, l.rows))), b = bake(l, mesh.userData.hand as Hand, w), x = 1 / (l.cols * l.cell), y = 1 / (l.rows * l.cell)
        mat.map = flat(b.colour, b.w, b.h, true, x, y); mat.normalMap = flat(b.normal, b.w, b.h, false, x, y); mat.roughnessMap = mat.metalnessMap = flat(b.rough, b.w, b.h, false, x, y)
      }
      return new THREE.Mesh(mesh.geometry, mat)
    })
  }

  dispose() { this.ended = true; clearTimeout(this.pause); this.worker?.terminate(); for (const p of this.panels.values()) { p.mesh.geometry.dispose(); p.look?.dispose() } this.panels.clear(); this.group.removeFromParent(); this.room.dispose() }
}
