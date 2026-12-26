import { BELLS } from './bells'
import { BREATH, CHANTS, read } from './chants'
import type { Stereo } from './dsp'
import { reach, type Space } from './echo'
import { LEAD_IN } from './voice'
import type { Args, Jobs, Render } from './worker'

export type Music = 'organ' | 'chant' | 'bells'
/** Where the listener stands, in metres as the viewer counts them, and how far indoors: 0 outside, 1 inside. */
export interface Place { x: number; z: number; inside: number
  /** Which way the listener faces, as the viewer counts it: 0 looks towards -z, and turning left is positive. */
  yaw?: number }
type Spot = { x: number; y: number; z: number }
export type Spots = Record<Music, Spot>
export interface SpaceAt extends Space {
  /** Where each sound comes from. Left out, the altar is taken to be at -z and the west front at +z. */
  spots?: Partial<Spots> }
/** What is being sung or played now, to show to the listener. */
export interface Playing { by: 'organ' | 'chant'; id: string; title: string; about: string; verse: number; verses: number }

/** A cathedral about the size of Notre-Dame, until the real one is given. */
export const DEFAULT_SPACE: Space = { volume: 84000, surface: 26000, length: 127, height: 33 }
const EAR = 1.65, AHEAD = 7
/** How loud each kind is at full level, matched by measurement so that none drowns another. */
const LOUD: Record<Music, number> = { organ: 0.58, chant: 0.62, bells: 1.05 }
/** Bells strike in the open; the other two inside. */
const OUTDOORS: Record<Music, boolean> = { organ: false, chant: false, bells: true }
const KINDS: Music[] = ['organ', 'chant', 'bells']

export function spotsFor(s: SpaceAt): Spots {
  return {
    chant: { x: 0, y: 1.6, z: -s.length * 0.27 },
    // Gothic organs often hung high on the north wall of the nave, like a swallow's nest.
    organ: { x: -6, y: s.height * 0.4, z: s.length * 0.02 },
    bells: { x: -9, y: s.height * 1.35, z: s.length * 0.47 }, ...s.spots,
  }
}

/** What one source sounds like from a place: loudness straight to the ear, how much goes into the echo, how dull, and from which side. */
export function hear(kind: Music, p: Place, spot: Spot, s: Space) {
  const dx = spot.x - p.x, dz = spot.z - p.z, flat = Math.hypot(dx, dz), far = Math.hypot(flat, spot.y - EAR), inside = Math.min(1, Math.max(0, p.inside)), yaw = p.yaw ?? 0
  const right = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(4, flat), ahead = (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / Math.max(4, flat)
  const blend = (out: number, inn: number) => out + (inn - out) * inside, behind = 1 - 0.35 * Math.max(0, -ahead)
  if (OUTDOORS[kind]) return { direct: blend(Math.min(1, 42 / far), 0.09 * Math.min(1, 42 / far)), send: 0.24 * inside, tone: 700 * (14000 / 700 * behind) ** (1 - inside), pan: right * blend(0.8, 0.3) }
  return { direct: Math.min(1.5, reach(s) / Math.max(4, far)) * blend(0.05, 1), send: 1, tone: 500 * (16000 / 500) ** inside * behind, pan: right * blend(0.4, 0.75) }
}

/** The working thread, with one voice per question. */
function hand(): { render: Render; end: () => void } {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), open = new Map<number, [(v: never) => void, (e: Error) => void]>(); let n = 0
  w.onmessage = (e: MessageEvent<{ id: number; value?: never; error?: string }>) => { const o = open.get(e.data.id); open.delete(e.data.id); if (e.data.error) o?.[1](new Error(e.data.error)); else o?.[0](e.data.value as never) }
  w.onerror = e => { for (const o of open.values()) o[1](new Error(e.message || 'sound worker')); open.clear() }
  return { render: (job, rate, ...args) => new Promise((yes, no) => { const id = ++n; open.set(id, [yes as (v: never) => void, no]); w.postMessage({ id, job, rate, args }) }), end: () => w.terminate() }
}

interface Channel { group: GainNode; tone: BiquadFilterNode; direct: GainNode; pan: StereoPannerNode; send: GainNode }
interface Graph { out: GainNode; bus: GainNode; wet: GainNode; veil: BiquadFilterNode; feet: GainNode; feetSend: GainNode; on: Record<Music, Channel> }
/** One performance. Dropping it fades it and lets the echo finish the phrase. */
interface Cue { gain: GainNode; over: boolean }

/** The sound of a walk through the cathedral. Nothing is recorded: every pipe, voice and bell is worked out from numbers. */
export class Sound {
  /** Called when the music moves to another verse, and with null when it ends. */
  onPlaying: ((p: Playing | null) => void) | null = null
  private ctx: AudioContext | null = null
  private hand: { render: Render; end: () => void } | null = null
  private g!: Graph
  private running = false
  private space: SpaceAt = DEFAULT_SPACE
  private built: string | null = null
  private wanted = 0
  private echoTimer: ReturnType<typeof setTimeout> | undefined
  private room: { node: ConvolverNode; gain: GainNode } | null = null
  private place: Place = { x: 0, z: 0, inside: 1 }
  private placed = -1e9
  private placeTimer: ReturnType<typeof setTimeout> | undefined
  private state: Record<Music, { on: boolean; level: number }> = { organ: { on: false, level: 0.8 }, chant: { on: false, level: 0.8 }, bells: { on: false, level: 0.8 } }
  private cue: Cue | null = null
  private ringing: Cue | null = null
  private at = { piece: 0, verse: 0 }
  private bronze: Promise<AudioBuffer[]> | null = null
  private treads: Record<'stone' | 'grass', AudioBuffer[]> = { stone: [], grass: [] }
  private foot = 0
  private told: Playing | null = null
  private resting: ReturnType<typeof setTimeout> | undefined
  private seams: { context?: () => AudioContext; render?: Render }

  /** `seams` lets a test stand in for the browser. */
  constructor(seams: { context?: () => AudioContext; render?: Render } = {}) { this.seams = seams }

  /** Browsers stay silent until the listener clicks, so call this from a click. */
  async start() {
    clearTimeout(this.resting)
    if (!this.ctx) {
      this.ctx = this.seams.context?.() ?? new AudioContext({ latencyHint: 'interactive' })
      this.hand = this.seams.render ? { render: this.seams.render, end: () => {} } : hand()
      this.g = this.wire(this.ctx)
      this.buildEcho(0); this.arrange(true); void this.shoe()
    }
    const first = !this.running; this.running = true
    // A closed laptop or a phone call can leave the sound waiting, so this is asked every time.
    if (this.ctx.state !== 'running') await this.ctx.resume()
    if (!first || !this.running) return
    this.ramp(this.g.out.gain, 1, 0.25)
    this.perform(); this.ring()
  }

  /** Fades to silence and rests. What was switched on starts again with `start`. */
  stop() {
    if (!this.ctx || !this.running) return
    this.running = false
    this.drop(this.cue, 0.3); this.drop(this.ringing, 0.3); this.cue = this.ringing = null; this.tell(null)
    this.ramp(this.g.out.gain, 0, 0.25)
    const ctx = this.ctx; this.resting = setTimeout(() => { if (!this.running) void ctx.suspend() }, 1600)
  }

  /** Lets go of everything. The object cannot be used again. */
  dispose() {
    this.running = false; for (const t of [this.resting, this.echoTimer, this.placeTimer]) clearTimeout(t)
    this.drop(this.cue, 0.05); this.drop(this.ringing, 0.05); this.cue = this.ringing = null
    this.hand?.end(); void this.ctx?.close(); this.ctx = null; this.hand = null
  }

  /** Shapes the echo to the building. It may be called on every change: only the newest shape is built. */
  setSpace(s: SpaceAt) {
    if (![s.volume, s.surface, s.length, s.height].every(v => Number.isFinite(v) && v > 0)) return
    this.space = { ...s }
    if (this.ctx) { this.arrange(); this.buildEcho(250) }
  }

  /** Moves the listener. Cheap enough to call on every frame. */
  setPlace(p: Place) {
    if (![p.x, p.z, p.inside, p.yaw ?? 0].every(Number.isFinite)) return
    this.place = { ...p }
    if (!this.ctx) return
    const wait = 50 - (performance.now() - this.placed)
    if (wait <= 0) this.arrange(); else this.placeTimer ??= setTimeout(() => this.arrange(), wait)
  }

  /** Switches one kind of music on or off, at a level from 0 to 1. With both on, the organ gives out each verse and the choir sings it. */
  play(kind: Music, on: boolean, level = this.state[kind].level) {
    const s = this.state[kind], turned = s.on !== on
    s.on = on; if (Number.isFinite(level)) s.level = Math.min(1, Math.max(0, level))
    if (!this.ctx) return
    this.ramp(this.g.on[kind].group.gain, this.loud(kind), 0.15)
    if (!turned || !this.running) return
    if (kind === 'bells') this.ring(); else this.perform()
  }

  /** One footstep, on stone inside and grass outside. Left and right follow each other. */
  footstep() {
    if (!this.ctx || !this.running) return
    const kind = this.place.inside > 0.5 ? 'stone' : 'grass', set = this.treads[kind]
    if (!set.length) return
    // Never the same step twice running, and always the other foot.
    this.foot = (this.foot + 1 + 2 * Math.floor(Math.random() * (set.length / 2 - 1))) % set.length
    const n = this.ctx.createBufferSource(), v = this.ctx.createGain()
    n.buffer = set[this.foot]; n.playbackRate.value = 0.95 + Math.random() * 0.1; v.gain.value = 0.3 + Math.random() * 0.1
    n.connect(v); v.connect(this.g.feet); v.connect(this.g.feetSend); n.onended = () => { n.disconnect(); v.disconnect() }; n.start()
  }

  private tell(p: Playing | null) { if (p || this.told) { this.told = p; this.onPlaying?.(p) } }
  private loud(k: Music) { return this.state[k].level ** 1.6 * LOUD[k] }
  private ramp(p: AudioParam, v: number, slow: number) { p.setTargetAtTime(v, this.ctx!.currentTime, slow) }

  private wire(ctx: AudioContext): Graph {
    const gain = (v: number, to?: AudioNode) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n }
    // A soft ceiling: untouched below two thirds of full scale, then rounded off, so a crowded moment never crackles.
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(4097)
    // The shaper hears a quarter of the signal, because its curve only covers -1 to 1.
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.65 ? a : 0.65 + 0.33 * Math.tanh((a - 0.65) / 0.33)) }
    ceiling.curve = curve; ceiling.connect(ctx.destination)
    const out = gain(0, gain(0.25, ceiling)), wet = gain(1, out), veil = ctx.createBiquadFilter(), bus = gain(1)
    veil.type = 'lowpass'; veil.Q.value = 0.5; veil.frequency.value = 16000; veil.connect(wet)
    const on = Object.fromEntries(KINDS.map(k => {
      const group = gain(this.loud(k)), tone = ctx.createBiquadFilter(), direct = gain(0), pan = ctx.createStereoPanner(), send = gain(0, bus)
      tone.type = 'lowpass'; tone.Q.value = 0.5; group.connect(tone); tone.connect(direct); direct.connect(pan); pan.connect(out)
      // Bells reach the nave through stone, so their echo is as dull as they are.
      ;(OUTDOORS[k] ? tone : group).connect(send)
      return [k, { group, tone, direct, pan, send }]
    })) as unknown as Record<Music, Channel>
    return { out, bus, wet, veil, feet: gain(1, out), feetSend: gain(0, bus), on }
  }

  private arrange(now = false) {
    clearTimeout(this.placeTimer); this.placeTimer = undefined; this.placed = performance.now()
    const spots = spotsFor(this.space), set = (p: AudioParam, v: number) => { if (now) p.value = v; else this.ramp(p, v, 0.09) }, inside = Math.min(1, Math.max(0, this.place.inside))
    for (const k of KINDS) { const h = hear(k, this.place, spots[k], this.space), c = this.g.on[k]; set(c.direct.gain, h.direct); set(c.send.gain, h.send); set(c.tone.frequency, h.tone); set(c.pan.pan, h.pan) }
    // From outside, the music is heard through the doors.
    set(this.g.wet.gain, 0.12 + 0.88 * inside); set(this.g.veil.frequency, 450 * (16000 / 450) ** inside); set(this.g.feetSend.gain, 0.22 * inside)
  }

  private buildEcho(wait: number) {
    const s = this.space, key = [s.volume, s.surface, s.length, s.height].map(v => v.toPrecision(3)).join()
    clearTimeout(this.echoTimer); const turn = ++this.wanted
    if (key === this.built) return
    this.echoTimer = setTimeout(async () => {
      const ctx = this.ctx; if (!ctx) return
      try {
        const e = await this.make('echo', { volume: s.volume, surface: s.surface, length: s.length, height: s.height })
        if (turn !== this.wanted || ctx !== this.ctx) return
        const node = ctx.createConvolver(), gain = ctx.createGain(), old = this.room, t = ctx.currentTime
        // The echo comes already measured, so the browser must not rescale it.
        node.normalize = false; node.buffer = this.buffer(e); gain.gain.setValueAtTime(old ? 0 : 1, t); gain.gain.linearRampToValueAtTime(1, t + 1.2)
        this.g.bus.connect(node); node.connect(gain); gain.connect(this.g.veil); this.room = { node, gain }; this.built = key
        if (old) { old.gain.gain.setValueAtTime(1, t); old.gain.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(() => { this.g.bus.disconnect(old.node); old.node.disconnect(); old.gain.disconnect() }, 1500) }
      } catch (err) { this.failed(err) }
    }, wait)
  }

  private make<K extends keyof Jobs>(job: K, ...args: Args<K>) { return this.hand!.render(job, this.ctx!.sampleRate, ...args) }
  private buffer(s: Stereo) { const b = this.ctx!.createBuffer(2, s.left.length, this.ctx!.sampleRate); b.copyToChannel(s.left, 0); b.copyToChannel(s.right, 1); return b }
  private failed(e: unknown) { if (this.ctx) console.error('Sound:', e) }

  private async shoe() {
    try { for (const k of ['stone', 'grass'] as const) for (let i = 0; i < 8; i++) { const s = await this.make('step', k, i); if (!this.ctx) return; this.treads[k].push(this.buffer(s)) } } catch (e) { this.failed(e) }
  }

  private open(k: Music): Cue { const gain = this.ctx!.createGain(); gain.connect(this.g.on[k].group); return { gain, over: false } }
  private drop(c: Cue | null, slow = 0.5) { if (!c || c.over) return; c.over = true; if (this.ctx) this.ramp(c.gain.gain, 0, slow); setTimeout(() => c.gain.disconnect(), slow * 8000) }
  /** Waits by the sound's own clock, which stops when it is suspended. False means the performance was dropped. */
  private async until(t: number, c: Cue) {
    while (!c.over && this.ctx && this.ctx.currentTime < t) await new Promise(r => setTimeout(r, Math.min(400, Math.max(20, (t - this.ctx!.currentTime) * 1000))))
    return !c.over && !!this.ctx
  }
  private sound(b: AudioBuffer, c: Cue, at: number, level = 1, bright = 0) {
    const ctx = this.ctx!, n = ctx.createBufferSource(), nodes: AudioNode[] = [n]; n.buffer = b
    if (level !== 1) { const v = ctx.createGain(); v.gain.value = level; nodes.push(v) }
    if (bright) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = bright; nodes.push(f) }
    nodes.reduce((a, d) => { a.connect(d); return d }).connect(c.gain)
    n.onended = () => nodes.forEach(x => x.disconnect())
    // A phrase that is worked out late starts from where it should already be.
    const late = Math.max(0, ctx.currentTime - at); if (late < b.duration) n.start(Math.max(ctx.currentTime, at), late)
  }

  /** Chooses who sings or plays, and carries on through the chants until something changes. */
  private perform() {
    this.drop(this.cue); this.cue = null
    const { organ, chant } = this.state
    if (!this.running) return
    if (!organ.on && !chant.on) { this.tell(null); return }
    this.cue = this.open(chant.on ? 'chant' : 'organ')
    void this.recite(this.cue, organ.on, chant.on).catch(e => this.failed(e))
  }

  private async recite(cue: Cue, organ: boolean, chant: boolean) {
    const gains: Partial<Record<Music, GainNode>> = { [chant ? 'chant' : 'organ']: cue.gain }
    if (organ && chant) {
      // The organ gets a gain of its own that follows the performance.
      const o = this.ctx!.createGain(); o.connect(this.g.on.organ.group); gains.organ = o
    }
    let t = this.ctx!.currentTime + 0.35, missed = 0
    const speak = async (by: 'organ' | 'chant', only = Infinity) => {
      const { piece, verse } = this.at, c = CHANTS[piece], lines = read(c.verses[verse], c.clef), count = Math.min(only, lines.length), lead = by === 'chant' ? LEAD_IN : 0
      for (let l = 0; l < count; l++) {
        if (!(await this.until(t - AHEAD, cue))) return false
        // One bad line is passed over. Several in a row mean something is broken.
        const p = await this.make(by, piece, verse, l).catch(e => { this.failed(e); return null })
        if (cue.over || !this.ctx) return false
        if (!p) { if (++missed > 3) return false; continue }
        missed = 0
        // A slow machine delays the music; it never swallows the start of a line.
        t = Math.max(t, this.ctx.currentTime + lead + 0.08)
        this.sound(this.buffer(p), { gain: gains[by]!, over: false }, t - lead)
        if (l === 0) { const say = { by, id: c.id, title: c.title, about: c.about, verse: verse + 1, verses: c.verses.length }; void this.until(t, cue).then(ok => { if (ok) this.tell(say) }) }
        t += p.length
      }
      return true
    }
    try {
      for (;;) {
        if (organ && !(await speak('organ', chant ? 1 : Infinity))) return
        if (chant) { if (organ) t += BREATH[';']; if (!(await speak('chant'))) return }
        const last = this.at.verse === CHANTS[this.at.piece].verses.length - 1
        // After a chant the echo is left to die in silence before the next.
        t += last ? 9 : 1.4
        // The next verse is chosen only when this one has been heard, so that a change takes up here.
        if (!(await this.until(t - AHEAD, cue))) return
        this.at = last ? { piece: (this.at.piece + 1) % CHANTS.length, verse: 0 } : { ...this.at, verse: this.at.verse + 1 }
      }
    } finally { const o = organ && chant ? gains.organ : null; if (o && this.ctx) { this.ramp(o.gain, 0, 0.5); setTimeout(() => o.disconnect(), 4000) } }
  }

  /** The bells join one by one, the smallest first, and stop by being left to swing down. */
  private ring() {
    const on = this.running && this.state.bells.on
    if (!on) { if (this.ringing) this.ringing.over = true; if (this.ringing && !this.running) this.drop(this.ringing); this.ringing = null; return }
    if (this.ringing) return
    const cue = (this.ringing = this.open('bells'))
    this.bronze ??= Promise.all(BELLS.map((_, i) => this.make('bell', i))).then(all => all.map(s => this.buffer(s)))
    this.bronze.then(bells => {
      if (cue.over || !this.ctx) return
      const from = this.ctx.currentTime + 0.2
      for (const [i, b] of BELLS.entries()) void this.swing(cue, bells[i], b, from + (BELLS.length - 1 - i) * 4.3)
    }).catch(e => { this.bronze = null; this.failed(e) })
  }

  private async swing(cue: Cue, sound: AudioBuffer, b: (typeof BELLS)[number], from: number) {
    let t = from
    for (let n = 0; ; n++) {
      if (!(await this.until(t - 1.2, cue))) return
      // The first strokes are light, while the ringers bring the bell up to its full swing.
      const up = Math.min(1, 0.3 + n * 0.1), hit = up * (0.9 + Math.random() * 0.16) * (n % 2 ? 0.93 : 1)
      this.sound(sound, cue, Math.max(t, this.ctx!.currentTime + 0.02), b.level * hit, 2200 + 9000 * hit ** 2)
      t = Math.max(t, this.ctx!.currentTime) + b.swing * (0.93 + 0.07 * up) + (Math.random() - 0.5) * 0.03
    }
  }
}
