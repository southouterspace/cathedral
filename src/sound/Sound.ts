import { FOUR, sample, strokes, type Bell, type Occasion, type Ring, type Stroke } from './bells'
import { BREATH, CHANTS, read } from './chants'
import { chance, type Stereo } from './dsp'
import { reach, type Space } from './echo'
import STEPS from './recorded/steps.json'
import STRUCK from './recorded/bells.json'
import { clapper, load, TAPES, type Load, type Taken, type Tape } from './recordings'
import { SONGS } from './songs'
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
/** What is being sung or played now, to show to the listener. `credit` names the singers and must be shown wherever their recording is heard. */
export interface Playing { by: 'organ' | 'chant'; id: string; title: string; about: string; verse: number; verses: number; credit?: string }

/** A cathedral about the size of Notre-Dame, until the real one is given. */
export const DEFAULT_SPACE: Space = { volume: 84000, surface: 26000, length: 127, height: 33 }
const EAR = 1.65, AHEAD = 7
/** How loud each kind is at full level, matched by measurement so that none drowns another. */
const LOUD: Record<Music, number> = { organ: 0.58, chant: 0.62, bells: 1.25 }
/** Bells strike in the open; the other two inside. */
const OUTDOORS: Record<Music, boolean> = { organ: false, chant: false, bells: true }
const KINDS = ['organ', 'chant'] as const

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
interface Graph { ceiling: AudioNode; out: GainNode; bus: GainNode; wet: GainNode; veil: BiquadFilterNode; feet: GainNode; feetSend: GainNode; on: Record<'organ' | 'chant', Channel> }
/** A bell in its place in the tower. */
interface Hung { bell: Bell; ch: Channel }
/** One performance. Dropping it fades it and lets the echo finish the phrase. */
interface Cue { gain: GainNode; over: boolean }

/** Someone who plays the organ that was designed for this church, in place of the recorded one. */
export interface Organist {
  /** Plays one piece, and ends when it has been heard or `stop` is called. */
  play(tell: (p: Playing) => void): Promise<void>
  stop(): void
}

/** What a test puts in the browser's place. */
export interface Seams { context?: () => AudioContext; render?: Render; load?: Load }

/** The sound of a walk through the cathedral: real voices, pipes, bells and footsteps, heard in an echo shaped to the building. */
export class Sound {
  /** Called when the music moves to another verse, and with null when it ends. */
  onPlaying: ((p: Playing | null) => void) | null = null
  private ctx: AudioContext | null = null
  private hand: { render: Render; end: () => void } | null = null
  private g!: Graph
  private running = false
  private furnished = false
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
  private ringing: { over: boolean } | null = null
  /** Where the organ is among its chants, and where the choir is among its songs. */
  private at = { piece: 0, verse: 0, song: 0, clip: 0 }
  private tapes = new Map<string, Promise<Taken>>()
  private piped: Promise<unknown> | null = null
  private ringOf: Ring | null = null
  private hung: Hung[] = []
  private occasion: Occasion = 'feast'
  private trial: { over: boolean; gain: GainNode } | null = null
  private steps: Taken | null = null
  private organist: Organist | null = null
  private foot = 0
  private told: Playing | null = null
  private resting: ReturnType<typeof setTimeout> | undefined
  private seams: Seams

  /** `seams` lets a test stand in for the browser. */
  constructor(seams: Seams = {}) { this.seams = seams }

  private async wake() {
    clearTimeout(this.resting)
    if (!this.ctx) {
      this.ctx = this.seams.context?.() ?? new AudioContext({ latencyHint: 'interactive' })
      this.hand = this.seams.render ? { render: this.seams.render, end: () => {} } : hand()
      this.g = this.wire(this.ctx); this.hang(); this.arrange(true); void this.furnish()
    }
    // A closed laptop or a phone call can leave the sound waiting, so this is asked every time.
    if (this.ctx.state !== 'running') await this.ctx.resume()
  }
  /** Fetches the steps and the Minster's echo, which every walk needs. Without them the walk goes on, with a plainer echo and silent feet. */
  private async furnish() {
    const echo = this.tape('minster').then(({ buffer: b }) => this.make('clap', b.getChannelData(0).slice(), b.getChannelData(b.numberOfChannels - 1).slice())).catch(e => this.failed(e)).then(() => { this.furnished = true; this.buildEcho(0) })
    await Promise.all([echo, this.tape('steps').then(t => { this.steps = t }, e => this.failed(e))])
  }
  private rest() { const ctx = this.ctx; clearTimeout(this.resting); if (ctx && !this.running && !this.trial) this.resting = setTimeout(() => { if (!this.running && !this.trial) void ctx.suspend() }, 1600) }

  /** Browsers stay silent until the listener clicks, so call this from a click. */
  async start() {
    const first = !this.running; this.running = true
    await this.wake()
    if (!first || !this.running || !this.ctx) return
    this.ramp(this.g.out.gain, 1, 0.25)
    this.perform(); this.ring()
  }

  /** Fades to silence and rests. What was switched on starts again with `start`. */
  stop() {
    if (!this.ctx || !this.running) return
    this.running = false
    this.drop(this.cue, 0.3); this.organist?.stop(); this.hush(); this.cue = null; this.tell(null)
    this.ramp(this.g.out.gain, 0, 0.25)
    this.rest()
  }

  /** Lets go of everything. The object cannot be used again. */
  dispose() {
    this.running = false; for (const t of [this.resting, this.echoTimer, this.placeTimer]) clearTimeout(t)
    this.drop(this.cue, 0.05); this.organist?.stop(); this.hush(); this.cue = null; if (this.trial) this.trial.over = true
    this.hand?.end(); void this.ctx?.close(); this.ctx = null; this.hand = null
  }

  /** Shapes the echo to the building. It may be called on every change: only the newest shape is built. */
  setSpace(s: SpaceAt) {
    if (![s.volume, s.surface, s.length, s.height].every(v => Number.isFinite(v) && v > 0)) return
    this.space = { ...s }
    if (this.ctx) { this.arrange(); if (this.furnished) this.buildEcho(250) }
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
    if (kind === 'bells') for (const h of this.hung) this.ramp(h.ch.group.gain, this.loud(kind), 0.15)
    else this.ramp(this.g.on[kind].group.gain, this.loud(kind), 0.15)
    if (!turned || !this.running) return
    if (kind === 'bells') this.ring(); else this.perform()
  }

  /** The way into the organ's place in the church. What is sent there is heard from it, in the echo, once `start` has been called. */
  async seat(): Promise<{ ctx: AudioContext; into: AudioNode }> { await this.wake(); if (!this.ctx) throw new Error('the sound was put away'); this.rest(); return { ctx: this.ctx, into: this.g.on.organ.group } }

  /** Gives the organ to a player of its own, or with null back to the recorded one. */
  setOrganist(o: Organist | null) {
    if (o === this.organist) return
    this.organist?.stop(); this.organist = o
    if (this.ctx && this.running && this.state.organ.on) this.perform()
  }

  /** Hangs the tower's bells. The newest set wins, and an empty one is silence. Until it is called four bells hang where `Spots` says. */
  setBells(r: Ring) {
    const bells = r.bells.filter(b => b.hz > 0 && [b.hz, b.x, b.y, b.z, b.diameter, b.period].every(Number.isFinite)).slice(0, 12), open = Number.isFinite(r.open) ? Math.min(1, Math.max(0, r.open)) : 1, was = this.ringOf
    this.ringOf = { bells: bells.map(b => ({ ...b })), open }
    if (!this.ctx) return
    // Only the louvres moved: the ringers need not stop.
    if (was && JSON.stringify(was.bells) === JSON.stringify(this.ringOf.bells)) { this.arrange(); return }
    this.hang(); this.arrange(true)
    if (this.ringing) { this.hush(); this.ring() }
  }

  /** What the bells ring for when they are switched on. */
  setOccasion(o: Occasion) { if (o === this.occasion) return; this.occasion = o; if (this.ringing) { this.hush(); this.ring() } }

  /**
   * Lets someone hear bells while choosing them, close by and without the echo. `one` strikes the first bell, `each` goes
   * through them, `peal` rings them together. Call it from a click: it wakes the sound if nothing has. A new hearing ends the last.
   * `far` is how many metres off the listener stands. Air takes the high notes as it would. Loudness falls by half as
   * many decibels as it would, so that a far bell can still be heard from a loudspeaker.
   */
  previewBells(bells: Bell[], how: 'one' | 'peal' | 'each', open = 1, far = 50): { stop: () => void } {
    this.endTrial()
    const trial = { over: false, gain: null as unknown as GainNode }, end = () => { if (this.trial === trial) this.endTrial(); else trial.over = true }
    void (async () => {
      this.trial = trial
      await this.wake(); if (trial.over || !this.ctx) return
      const tone = this.ctx.createBiquadFilter(); trial.gain = this.ctx.createGain(); trial.gain.gain.value = 0.9 * Math.sqrt(50 / Math.max(50, far))
      tone.type = 'lowpass'; tone.Q.value = 0.5; tone.frequency.value = Math.min(2500 * (18000 / 2500) ** Math.min(1, Math.max(0, open)), far > 60 ? 800 * (2000 / far) ** 0.6 : 18000); trial.gain.connect(tone); tone.connect(this.g.ceiling)
      const tape = await this.tape('bells'), from = this.ctx.currentTime + 0.06; let last = 0
      for (const s of sample(bells, how, chance(bells.length + 7))) { if (!(await this.until(from + s.at - 0.6, trial))) return; this.strike(tape, bells[s.bell], s.hit, from + s.at, trial.gain); last = s.at }
      if (await this.until(from + last + 9, trial)) end()
    })().catch(e => { this.failed(e); end() })
    return { stop: end }
  }
  private endTrial() {
    const t = this.trial; if (!t) return
    this.trial = null; t.over = true; if (t.gain && this.ctx) { this.ramp(t.gain.gain, 0, 0.12); setTimeout(() => t.gain.disconnect(), 1500) }
    this.rest()
  }

  /** One footstep, on stone inside and grass outside. Left and right follow each other. */
  footstep() {
    if (!this.ctx || !this.running) return
    const tape = this.steps, set = STEPS[this.place.inside > 0.5 ? 'stone' : 'grass']
    if (!tape) return
    // Never the same step twice running, and always the other foot.
    this.foot = (this.foot + 1 + 2 * Math.floor(Math.random() * (set.length / 2 - 1))) % set.length
    const n = this.ctx.createBufferSource(), v = this.ctx.createGain(), [from, long] = set[this.foot]
    n.buffer = tape.buffer; n.playbackRate.value = 0.95 + Math.random() * 0.1; v.gain.value = 0.16 + Math.random() * 0.05
    n.connect(v); v.connect(this.g.feet); v.connect(this.g.feetSend); n.onended = () => { n.disconnect(); v.disconnect() }; n.start(0, tape.zero + from, long)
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
    return { ceiling: gain(0.25, ceiling), out, bus, wet, veil, feet: gain(1, out), feetSend: gain(0, bus), on: { organ: this.channel('organ', ctx, out, bus), chant: this.channel('chant', ctx, out, bus) } }
  }

  private channel(k: Music, ctx: AudioContext, out: AudioNode, bus: AudioNode): Channel {
    const group = ctx.createGain(), tone = ctx.createBiquadFilter(), direct = ctx.createGain(), pan = ctx.createStereoPanner(), send = ctx.createGain()
    group.gain.value = this.loud(k); direct.gain.value = send.gain.value = 0
    tone.type = 'lowpass'; tone.Q.value = 0.5; group.connect(tone); tone.connect(direct); direct.connect(pan); pan.connect(out); send.connect(bus)
    // Bells reach the nave through stone, so their echo is as dull as they are.
    ;(OUTDOORS[k] ? tone : group).connect(send)
    return { group, tone, direct, pan, send }
  }

  /** Gives every bell its own place to be heard from. The old ones are left to die away first. */
  private hang() {
    const old = this.hung, s = spotsFor(this.space).bells
    if (old.length) setTimeout(() => { for (const { ch } of old) for (const n of [ch.group, ch.tone, ch.direct, ch.pan, ch.send]) n.disconnect() }, 30000)
    const bells = this.ringOf?.bells ?? FOUR.map((b, i) => ({ ...b, x: s.x + (i % 2 ? 1.4 : -1.4), y: s.y, z: s.z + (i > 1 ? 1.2 : -1.2) }))
    this.hung = bells.map(bell => ({ bell, ch: this.channel('bells', this.ctx!, this.g.out, this.g.bus) }))
  }

  private arrange(now = false) {
    clearTimeout(this.placeTimer); this.placeTimer = undefined; this.placed = performance.now()
    const spots = spotsFor(this.space), set = (p: AudioParam, v: number) => { if (now) p.value = v; else this.ramp(p, v, 0.09) }, inside = Math.min(1, Math.max(0, this.place.inside))
    const put = (c: Channel, h: ReturnType<typeof hear>, send = 1, open = 1) => { set(c.direct.gain, h.direct * (0.3 + 0.7 * open)); set(c.send.gain, h.send * send * (0.3 + 0.7 * open)); set(c.tone.frequency, h.tone * (0.25 + 0.75 * open)); set(c.pan.pan, h.pan) }
    // A choir recorded in a church brings some echo of its own.
    for (const k of KINDS) put(this.g.on[k], hear(k, this.place, spots[k], this.space), k === 'chant' ? SONGS[this.at.song].send : 1)
    for (const { bell, ch } of this.hung) put(ch, hear('bells', this.place, this.ringOf ? bell : { ...spots.bells, x: spots.bells.x + (bell.hz % 3) - 1 }, this.space), 1, this.ringOf?.open ?? 1)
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

  /** A recording, fetched once. One that failed is asked for again next time. */
  private tape(name: Tape | string): Promise<Taken> {
    const url = name in TAPES ? TAPES[name as Tape] : name, had = this.tapes.get(url); if (had) return had
    const got = (this.seams.load ?? load)(url, this.ctx!).then(buffer => ({ buffer, zero: name === 'organ' || name === 'bells' ? clapper(buffer) : 0 }))
    this.tapes.set(url, got); got.catch(() => this.tapes.delete(url)); return got
  }
  /** Hands the recorded pipes to the working thread. */
  private pipework() {
    return (this.piped ??= this.tape('organ').then(t => { this.tapes.delete(TAPES.organ); return this.make('pipes', t.buffer.getChannelData(0).slice(), t.zero) }).catch(e => { this.piped = null; throw e }))
  }

  private open(k: 'organ' | 'chant'): Cue { const gain = this.ctx!.createGain(); gain.connect(this.g.on[k].group); return { gain, over: false } }
  private drop(c: Cue | null, slow = 0.5) { if (!c || c.over) return; c.over = true; if (this.ctx) this.ramp(c.gain.gain, 0, slow); setTimeout(() => c.gain.disconnect(), slow * 8000) }
  /** Waits by the sound's own clock, which stops when it is suspended. False means the performance was dropped. */
  private async until(t: number, c: { over: boolean }) {
    while (!c.over && this.ctx && this.ctx.currentTime < t) await new Promise(r => setTimeout(r, Math.min(400, Math.max(20, (t - this.ctx!.currentTime) * 1000))))
    return !c.over && !!this.ctx
  }
  private sound(b: AudioBuffer, to: AudioNode, at: number, level = 1) {
    const ctx = this.ctx!, n = ctx.createBufferSource(), v = ctx.createGain(); n.buffer = b; v.gain.value = level; n.connect(v); v.connect(to)
    n.onended = () => { n.disconnect(); v.disconnect() }
    // A phrase that comes late starts from where it should already be.
    const late = Math.max(0, ctx.currentTime - at); if (late < b.duration) n.start(Math.max(ctx.currentTime, at), late)
  }

  /** Chooses who sings or plays, and carries on through the chants until something changes. */
  private perform() {
    this.drop(this.cue); this.organist?.stop(); this.cue = null
    const { organ, chant } = this.state, player = this.organist
    if (!this.running) return
    if (!organ.on && !chant.on) { this.tell(null); return }
    this.cue = this.open(chant.on ? 'chant' : 'organ')
    void (player && organ.on && !chant.on ? this.voluntary(this.cue, player) : this.recite(this.cue, organ.on && !player, chant.on, organ.on ? player : null)).catch(e => this.failed(e))
  }

  /** The organist plays one piece after another, with time between for the echo to die. */
  private async voluntary(cue: Cue, player: Organist) {
    while (!cue.over && this.ctx) { await player.play(p => { if (!cue.over) this.tell(p) }); if (!this.ctx || !(await this.until(this.ctx.currentTime + 9, cue))) return }
  }

  /** `player` is an organist who waits while the choir sings, and plays between its songs. */
  private async recite(cue: Cue, organ: boolean, chant: boolean, player: Organist | null = null) {
    let t = this.ctx!.currentTime + 0.35, missed = 0
    const gains = { organ: cue.gain, chant: cue.gain }
    // With both, the organ gets a gain of its own that follows the performance.
    if (organ && chant) { gains.organ = this.ctx!.createGain(); gains.organ.connect(this.g.on.organ.group) }
    const say = (p: Playing, when: number) => void this.until(when, cue).then(ok => { if (ok) this.tell(p) })
    /** Plays some lines of a chant on the organ. False means that the performance was dropped, or that nothing works. */
    const play = async (piece: number, verse: number, only = Infinity, doh?: number) => {
      const c = CHANTS[piece], lines = read(c.verses[verse], c.clef), count = Math.min(only, lines.length)
      for (let l = 0; l < count; l++) {
        if (!(await this.until(t - AHEAD, cue))) return false
        // One bad line is passed over. Several in a row mean something is broken.
        const p = await this.pipework().then(() => this.make('organ', piece, verse, l, doh)).catch(e => { this.failed(e); return null })
        if (cue.over || !this.ctx) return false
        if (!p) { if (++missed > 3) return false; continue }
        missed = 0
        // A slow machine delays the music; it never swallows the start of a line.
        t = Math.max(t, this.ctx.currentTime + 0.08); this.sound(this.buffer(p), gains.organ, t)
        if (l === 0) say({ by: 'organ', id: c.id, title: c.title, about: c.about, verse: verse + 1, verses: c.verses.length }, t)
        t += p.length
      }
      return true
    }
    /** Lets the choir sing one stretch of a song. */
    const sing = async (song: number, clip: number) => {
      const s = SONGS[song], c = s.clips[clip]
      if (!(await this.until(t - AHEAD, cue))) return false
      const take = await this.tape(c.url).catch(e => { this.failed(e); return null })
      this.tapes.delete(c.url)
      if (cue.over || !this.ctx) return false
      if (!take) return ++missed <= 3
      missed = 0; t = Math.max(t, this.ctx.currentTime + 0.08); this.sound(take.buffer, gains.chant, t, s.level)
      say({ by: 'chant', id: s.id, title: s.title, about: s.about, verse: clip + 1, verses: s.clips.length, credit: s.credit }, t)
      t += c.next; return true
    }
    try {
      for (;;) {
        // The next piece is chosen only when this one has been heard, so that a change takes up here.
        if (!(await this.until(t - AHEAD, cue))) return
        if (chant) {
          const { song, clip } = this.at, s = SONGS[song]; this.arrange()
          // The organ gives out the melody at the singers' own pitch.
          if (organ && clip === 0 && s.organ) { if (!(await play(s.organ.piece, 0, s.organ.lines, s.organ.doh))) return; t += BREATH[';']; if (this.at.piece === s.organ.piece && !this.at.verse) this.at.piece = (s.organ.piece + 1) % CHANTS.length }
          // Where it does not know the melody, it plays a little of its own first.
          else if (organ && clip === 0) {
            const { piece, verse } = this.at, end = verse === CHANTS[piece].verses.length - 1
            if (!(await play(piece, verse, 2))) return
            t += 3; this.at = { ...this.at, piece: (piece + (end ? 1 : 0)) % CHANTS.length, verse: end ? 0 : verse + 1 }
          }
          if (!(await sing(song, clip))) return
          const last = clip === s.clips.length - 1
          if (last) t += 9
          if (!(await this.until(t - (last ? 4 : AHEAD), cue))) return
          this.at = { ...this.at, ...(last ? { song: (song + 1) % SONGS.length, clip: 0 } : { clip: clip + 1 }) }
          if (last && player) { if (!(await this.until(t - 2, cue))) return; await player.play(p => { if (!cue.over) this.tell(p) }); if (cue.over || !this.ctx) return; t = this.ctx.currentTime + 7 }
        } else {
          const { piece, verse } = this.at, last = verse === CHANTS[piece].verses.length - 1
          if (!(await play(piece, verse))) return
          // After a chant the echo is left to die in silence before the next.
          t += last ? 9 : 1.4
          if (!(await this.until(t - AHEAD, cue))) return
          this.at = { ...this.at, ...(last ? { piece: (piece + 1) % CHANTS.length, verse: 0 } : { verse: verse + 1 }) }
        }
      }
    } finally { if (organ && chant && this.ctx) { this.ramp(gains.organ.gain, 0, 0.5); setTimeout(() => gains.organ.disconnect(), 4000) } }
  }

  /** Sets the ringers to work. When they stop, the last strokes are left to die away. */
  private ring() {
    if (!this.running || !this.state.bells.on) { this.hush(); return }
    if (this.ringing) return
    const cue = (this.ringing = { over: false }), hung = this.hung
    void (async () => {
      const tape = await this.tape('bells'), from = this.ctx!.currentTime + 0.2; let late = 0
      for (const s of strokes(hung.map(h => h.bell), this.occasion, chance(Date.now() % 9973))) {
        if (!(await this.until(from + late + s.at - 1.2, cue))) return
        // Should the page fall behind, the ringers wait too, and never catch up in a rush.
        late += Math.max(0, this.ctx!.currentTime - (from + late + s.at))
        this.strike(tape, hung[s.bell].bell, s.hit, from + late + s.at, hung[s.bell].ch.group)
      }
    })().catch(e => { if (this.ringing === cue) this.ringing = null; this.failed(e) })
  }
  private hush() { if (this.ringing) this.ringing.over = true; this.ringing = null }

  /** One blow on a bell. A real bell of nearly this size is heard a little faster or slower, which is just how size changes a bell: pitch, overtones and dying away together. */
  private strike(tape: Taken, b: Bell, hit: Stroke['hit'], at: number, to: AudioNode) {
    const ctx = this.ctx!, far = (r: (typeof STRUCK)[number]) => Math.abs(Math.log(r.hz / b.hz)), near = Math.min(...STRUCK.map(far)), takes = STRUCK.filter(r => far(r) < near + 0.02), r = takes[Math.floor(Math.random() * takes.length)]
    const n = ctx.createBufferSource(), v = ctx.createGain(), f = ctx.createBiquadFilter(), pace = b.hz / r.hz
    n.buffer = tape.buffer; n.playbackRate.value = pace
    // Great bells are louder, and a light blow wakes fewer of the high notes.
    v.gain.value = r.gain * hit * Math.min(1.25, Math.max(0.4, (b.diameter / 1.5) ** 0.7)); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.min(20000, (1800 + 12000 * hit ** 2) * Math.max(0.7, pace))
    n.connect(v); v.connect(f); f.connect(to); n.onended = () => { n.disconnect(); v.disconnect(); f.disconnect() }
    n.start(Math.max(at, ctx.currentTime), tape.zero + r.start, r.long)
  }
}
