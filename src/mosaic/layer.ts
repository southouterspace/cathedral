import * as THREE from 'three/webgpu'
import { bake, type Hand } from './bake'
import type { Job, Made } from './compose'
import { designById, DESIGNS, START, type Placement } from './library'
import { Room, slabDress, slabMaterial, tesseraDress, tesseraMaterial, wear, type Dress, type Look, type Wear } from './material'
import { addSkin, unroll, type Flesh, type Skin, type Surface } from './skin'
import type { Answer, Ask } from './worker'

const mm = (v: number) => Math.round(v * 1000) / 1000
/** One mesh, and the surfaces it covers. */
interface Panel { mesh: THREE.Mesh; key: string; ids: string[] }
/** Laid work with its maps. `rough` while it is only the quick state. */
interface Work { made: Made; dress: Dress; rough: boolean }
interface Lot { key: string; job: Job; hand: Hand; ids: string[]; list: { s: Surface; k: Skin }[]; zoom: number }
/** How long the hand must rest before the true courses are laid, in milliseconds. Long enough that they do not slow the next of several quick changes. */
const REST = 600
/** Workers kept for the quick state: a group of vaults may have eight shapes to lay at once. */
const HANDS = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2))
/** How many pieces of laid work are kept to come back to. */
const KEPT = 40

/** A floor does not depend on where it lies: one pattern serves every place and size. */
const floorJob = (art: Job['art']): Job => ({ art, w: 1, h: 1, outline: [], holes: [], choice: { ...START, surface: '', design: art.floor! } })

/** Workers that take the jobs in turn and forget those no longer wanted. */
class Bench {
  private idle: Worker[] = []; private made = 0; private n = 0; private ended = false
  private queue: { ask: Ask; yes: (m?: Made) => void; no: (e: Error) => void; wanted: () => boolean }[] = []
  constructor(private readonly most: number, private readonly base: string) {}
  /** Undefined if it was dropped before its turn came. */
  ask(what: Pick<Ask, 'job' | 'quick' | 'files' | 'practice'>, wanted = () => true) { return new Promise<Made | undefined>((yes, no) => { this.queue.push({ ask: { ...what, id: ++this.n, base: this.base }, yes, no, wanted }); this.next() }) }
  private next() {
    while (!this.ended && this.queue.length) {
      const w = this.idle.pop() ?? (this.made < this.most ? (this.made++, new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })) : null); if (!w) return
      const q = this.queue.shift()!; if (!q.wanted()) { this.idle.push(w); q.yes(undefined); continue }
      const free = () => { this.idle.push(w); this.next() }
      w.onmessage = (e: MessageEvent<Answer>) => { if (e.data.error) q.no(new Error(e.data.error)); else q.yes(e.data.made); free() }
      w.onerror = e => { w.terminate(); this.made--; q.no(new Error(e.message || 'mosaic worker')); this.next() }
      this.all.add(w); w.postMessage(q.ask)
    }
  }
  private all = new Set<Worker>()
  /** Has long work stand still while something more urgent is done. */
  hold(hold: boolean) { for (const w of this.all) w.postMessage({ id: 0, base: '', hold } satisfies Ask) }
  end() { this.ended = true; for (const w of this.all) w.terminate(); this.queue.length = 0 }
}

/** Every mosaic in the building. Give it the surfaces and what was chosen for them; it lays the stones on threads of its own. */
export class MosaicLayer {
  group = new THREE.Group()
  room = new Room()
  /** Called when newly laid mosaic is in place, so that a frame can be drawn. */
  onReady?: () => void
  /** Called when one could not be laid. */
  onError?: (e: Error) => void
  /** One bench is kept for the quick state, so that it never waits behind long work. */
  private quick: Bench; private full: Bench
  private works = new Map<string, Work>()
  private asked = new Map<string, Promise<Work | undefined>>()
  private panels = new Map<string, Panel>()
  private tesserae = tesseraMaterial(this.room); private slabs = slabMaterial(this.room); private specks: THREE.Mesh[] = []
  private box = new THREE.Box3()
  private ended = false
  private next?: { surfaces: readonly Surface[]; choices: readonly Placement[] }
  private showing = false
  private rest?: ReturnType<typeof setTimeout>
  private live = new Set<string>()
  private skins = new WeakMap<Surface, Skin>()
  constructor(base = import.meta.env.BASE_URL) {
    const at = new URL(base, location.href).href; this.group.name = 'mosaic'
    // Two specks too small to see have both shaders built with the first frame, so that no choice has to wait for them.
    for (const look of [this.tesserae, this.slabs]) {
      const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * 3), n)); g.setIndex([0, 1, 2])
      const m = new THREE.Mesh(g, look.mat); m.receiveShadow = true; m.frustumCulled = false; m.userData.wear = wear(look.blank, { joint: 0.1, tilt: 0 }); this.specks.push(m); this.group.add(m)
    }
    this.quick = new Bench(HANDS, at); this.full = new Bench(Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 3)), at)
    // The benches are opened, and the few things that are slow to fetch or cut are got ready, before anyone asks.
    const files = DESIGNS.flatMap(d => d.art.file ?? []), practice = [...DESIGNS.filter(d => d.art.scene).filter((_, i) => i % 7 === 0), ...DESIGNS.filter(d => d.art.pattern)].map((d): Job => ({ art: d.art, w: 6, h: 6, outline: [[0, 0], [6, 0], [6, 6], [0, 6]], holes: [], choice: { ...START, surface: '', design: d.id } }))
    for (let i = 0; i < HANDS; i++) void this.quick.ask({ files, practice }).catch(() => undefined)
    for (const d of DESIGNS) if (d.art.floor) void this.work(JSON.stringify(floorJob(d.art)), floorJob(d.art), 1).catch(() => undefined)
  }

  /** True while stones are still being laid. */
  get busy() { return !!this.next || this.showing || this.rest !== undefined || [...this.live].some(k => this.works.get(k)?.rough !== false && !this.failed.has(k)) }
  private failed = new Set<string>()

  /** The laid work for a job: at once if it is at hand, and otherwise from a bench. */
  private work(key: string, job: Job, quick: number): Promise<Work | undefined> {
    const at = this.works.get(key); if (at && (quick || !at.rough)) return Promise.resolve(at)
    const id = `${quick > 0}${key}`; let p = this.asked.get(id)
    if (!p) {
      p = (quick ? this.quick : this.full).ask({ job, quick }, quick ? undefined : () => this.live.has(key)).then(made => {
        this.asked.delete(id); const was = this.works.get(key); if (!made || this.ended) return
        if (was && quick) return was
        const w: Work = { made, dress: made.kind === 'slabs' ? slabDress(made.slabs) : tesseraDress(made.laid), rough: quick > 0 }
        this.works.delete(key); this.works.set(key, w); if (was) { this.dress(key, w); was.dress.dispose() }
        return w
      }, e => { this.asked.delete(id); throw e })
      this.asked.set(id, p)
    }
    return p
  }
  /** Gives every mesh of this job its newest maps. */
  private dress(key: string, w: Work) { for (const p of this.panels.values()) if (p.key === key) { (p.mesh.userData.wear as Wear).dress = w.dress; p.mesh.userData.made = w.made } }

  /**
   * Shows these choices on these surfaces. Safe on every change of a slider. What is new appears first in simple courses,
   * within a few frames; once the hand rests, the true courses are laid and take their place.
   */
  set(surfaces: readonly Surface[], choices: readonly Placement[]) { this.next = { surfaces, choices }; clearTimeout(this.rest); this.rest = undefined; if (!this.showing) void this.run() }

  private async run() {
    this.showing = true; this.full.hold(true)
    try { while (this.next && !this.ended) { const { surfaces, choices } = this.next; this.next = undefined; await this.show(this.sort(surfaces, choices)) } } finally { this.showing = false; this.full.hold(false) }
    if (this.ended) return
    this.rest = setTimeout(() => { this.rest = undefined; void this.finish() }, REST)
  }

  /** Surfaces that will look the same are drawn as one mesh. */
  private sort(surfaces: readonly Surface[], choices: readonly Placement[]) {
    const sets = new Map<string, Lot>(), chosen = new Map<string, Placement>(); this.box.makeEmpty()
    for (const c of choices) if (!chosen.has(c.surface)) chosen.set(c.surface, c)
    for (const s of surfaces) {
      // A choice for one surface outranks a choice for its group.
      const c = chosen.get(s.id) ?? (s.group === undefined ? undefined : chosen.get(s.group)), { min, max } = this.box
      for (let i = 0; i < s.pos.length; i += 3) { const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2]; if (x < min.x) min.x = x; if (x > max.x) max.x = x; if (y < min.y) min.y = y; if (y > max.y) max.y = y; if (z < min.z) min.z = z; if (z > max.z) max.z = z }
      const d = c && designById(c.design); if (!c || !d) continue
      let k = this.skins.get(s); if (!k) this.skins.set(s, (k = unroll(s))); if (k.w < 0.05 || k.h < 0.05) continue
      const { joint, tilt, ...laid } = c, round = (r: [number, number][]) => r.map(([x, y]): [number, number] => [mm(Math.round(x * 50) / 50), mm(Math.round(y * 50) / 50)])
      // A pattern that fills its whole surface has no place to be moved from.
      const still = d.art.pattern !== undefined && d.art.pattern !== 'cross'
      const job: Job = d.art.floor ? floorJob(d.art) : { art: d.art, w: mm(Math.round(k.w * 50) / 50), h: mm(Math.round(k.h * 50) / 50), outline: round(k.outline), holes: k.holes.map(round), choice: { ...laid, ...(still && { x: 0, y: 0 }), joint: 0, tilt: 0, surface: '' } }
      const key = JSON.stringify(job), zoom = d.art.floor ? c.scale : 1, look = `${key}|${joint}|${tilt}|${zoom}`, set = sets.get(look) ?? { key, job, hand: { joint, tilt }, ids: [], list: [], zoom }
      set.ids.push(s.id); set.list.push({ s, k }); sets.set(look, set)
    }
    return sets
  }

  private sets = new Map<string, Lot>()
  private async show(sets: Map<string, Lot>) {
    this.sets = sets; this.live = new Set([...sets.values()].map(s => s.key)); for (const k of this.failed) if (!this.live.has(k)) this.failed.delete(k)
    const owed = new Set([...sets.values()].flatMap(s => s.ids))
    /** Takes down what nothing wants any more, once its place has been filled or is to be left bare. */
    const clear = () => { let any = false; for (const [look, p] of this.panels) if (!sets.has(look) && p.ids.every(id => !owed.has(id))) { p.mesh.removeFromParent(); p.mesh.geometry.dispose(); this.panels.delete(look); any = true } return any }
    // Many shapes at once, as in a whole row of vaults, share the time of three.
    const fresh = new Set([...sets.values()].filter(s => !this.works.has(s.key)).map(s => s.key)).size, share = Math.min(1, 3 / fresh)
    const waiting: Promise<void>[] = []; let now = false
    for (const [look, set] of sets) {
      const put = (w: Work) => { for (const id of set.ids) owed.delete(id); return this.hang(look, set, w) }, at = this.works.get(set.key)
      if (at) { now = put(at) || now; continue }
      waiting.push(this.work(set.key, set.job, share).then(w => { if (!w || this.ended) return; put(w); clear(); this.onReady?.() }, e => { this.failed.add(set.key); for (const id of set.ids) owed.delete(id); clear(); this.onError?.(e as Error) }))
    }
    if (clear() || now) this.onReady?.()
    await Promise.all(waiting)
    // What was used last stays longest. The few floors are always kept, for they are the slowest to cut.
    for (const k of this.live) { const w = this.works.get(k); if (w) { this.works.delete(k); this.works.set(k, w) } }
    for (const [k, w] of this.works) { if (this.works.size <= KEPT) break; if (w.made.kind !== 'slabs' && !this.live.has(k) && ![...this.panels.values()].some(p => p.key === k)) { w.dress.dispose(); this.works.delete(k) } }
  }

  /** False if it already hung there. */
  private hang(look: string, { key, list, hand, ids, zoom }: Lot, w: Work) {
    const old = this.panels.get(look), same = old && old.mesh.userData.list as Lot['list'] | undefined
    if (old && same && same.length === list.length && same.every((x, i) => x.s === list[i].s)) { const wore = old.mesh.userData.wear as Wear, fresh = wore.dress !== w.dress; wore.dress = w.dress; old.mesh.userData.made = w.made; return fresh }
    const flesh: Flesh = { pos: [], nor: [], uv: [], idx: [] }; for (const { s, k } of list) addSkin(flesh, s, k)
    // A floor's pattern is always cut at one size, and stretched by its map.
    if (zoom !== 1) for (let i = 0; i < flesh.uv.length; i++) flesh.uv[i] /= zoom
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flesh.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(flesh.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(flesh.uv, 2)); g.setIndex(flesh.idx)
    const data = { hand, made: w.made, list, wear: wear(w.dress, hand) }
    if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; old.mesh.userData = data; old.ids = ids; return true }
    const mesh = new THREE.Mesh(g, (w.made.kind === 'slabs' ? this.slabs : this.tesserae).mat); mesh.receiveShadow = true; mesh.userData = data
    this.panels.set(look, { mesh, key, ids }); this.group.add(mesh); return true
  }

  /** Lays the true courses of everything that is still in its quick state. */
  private async finish() {
    const todo = new Map<string, Lot>(); for (const s of this.sets.values()) if (this.works.get(s.key)?.rough && !this.failed.has(s.key)) todo.set(s.key, s)
    await Promise.all([...todo.values()].map(s => this.work(s.key, s.job, 0).then(w => { if (w && !this.ended) this.onReady?.() }, e => { this.failed.add(s.key); this.onError?.(e as Error) })))
  }

  /** Resolves once every stone is where it will stay. A still waits for it. */
  async settled() { while (this.busy && !this.ended) await new Promise(y => setTimeout(y, 50)) }

  /** Takes the picture of the room that gold and glass reflect. Call it once the light has settled, or changed. */
  reflect(renderer: THREE.WebGPURenderer, scene: THREE.Scene, eye: THREE.Vector3) {
    if (!this.panels.size) return
    const was = this.group.visible; this.group.visible = false
    try { this.room.take(renderer, scene, eye, this.box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-20, 0, -50), new THREE.Vector3(20, 35, 50)) : this.box.clone()) } finally { this.group.visible = was }
  }

  /** The same mosaics with ordinary maps, for the renderer of stills. The caller disposes of them. */
  stills(size = 2048): THREE.Mesh[] {
    return [...this.panels.values()].map(({ mesh }) => {
      const made = mesh.userData.made as Made
      const flat = (d: Uint8ClampedArray | Uint8Array, w: number, h: number, srgb: boolean, x = 1, y = 1) => { const t = new THREE.DataTexture(new Uint8Array(d), w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.repeat.set(x, y); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }
      const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 })
      if (made.kind === 'slabs') {
        const s = made.slabs, rough = new Uint8Array(s.colour.length), colour = new Uint8Array(s.colour); for (let i = 0; i < rough.length; i += 4) { rough[i + 1] = colour[i + 3]; rough[i + 3] = colour[i + 3] = 255 }
        const x = 1 / s.width, y = 1 / s.height; mat.map = flat(colour, s.w, s.h, true, x, y); mat.normalMap = flat(s.normal, s.w, s.h, false, x, y); mat.roughnessMap = mat.metalnessMap = flat(rough, s.w, s.h, false, x, y)
      } else {
        const l = made.laid, w = Math.min(size, Math.round((size * l.cols) / Math.max(l.cols, l.rows))), b = bake(l, mesh.userData.hand as Hand, w), x = 1 / (l.cols * l.cell), y = 1 / (l.rows * l.cell)
        mat.map = flat(b.colour, b.w, b.h, true, x, y); mat.normalMap = flat(b.normal, b.w, b.h, false, x, y); mat.roughnessMap = mat.metalnessMap = flat(b.rough, b.w, b.h, false, x, y)
      }
      return new THREE.Mesh(mesh.geometry, mat)
    })
  }

  dispose() { this.ended = true; clearTimeout(this.rest); this.quick.end(); this.full.end(); for (const p of this.panels.values()) p.mesh.geometry.dispose(); for (const w of this.works.values()) w.dress.dispose(); this.works.clear(); this.tesserae.dispose(); this.slabs.dispose(); for (const m of this.specks) m.geometry.dispose(); this.panels.clear(); this.group.removeFromParent(); this.room.dispose() }
}
