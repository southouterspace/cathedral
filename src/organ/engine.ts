import { pipesOf, type Division, type DivisionId, type OrganDesign } from './design'
import { demand, pipe, rankHz, settings, supply } from './pipes'
import { KINDS, type Kind, type Stop, type Tone } from './stops'

/** One recorded pipe, with places counted in samples of its bank. */
export interface Row { hz: number; start: number; from: number; to: number; release: number; end: number; gain: number }
export interface Bank { sound: Float32Array; rows: Row[] }
/** Rows as they are kept in the file: seconds from the clock's zero, then the level in decibels. */
export type Kept = [hz: number, start: number, from: number, to: number, release: number, end: number, level: number][]

const WELD = 0.012
/** Lays out a recording for playing. `zero` is where its own clock starts, in samples. */
export function stock(sound: Float32Array, kept: Kept, zero: number, rate: number): Bank {
  const at = (t: number) => zero + t * rate, out = sound.slice(), rows = kept.map(([hz, start, from, to, release, end, level]) => ({ hz, start: at(start), from: at(from), to: at(to), release: at(release), end: Math.min(out.length - 4, at(end)), gain: 10 ** (level / 20) }))
  // The end of each held stretch is melted into what comes before its beginning, so that it goes round without a seam.
  for (const p of rows) {
    const n = Math.floor(WELD * rate), last = Math.floor(p.to), round = p.to - p.from
    for (let i = last - n; i <= last + 3 && i < out.length; i++) { const u = Math.min(1, Math.max(0, (i - last + n) / n)); out[i] = out[i] * (1 - u) + read(sound, i - round) * u }
  }
  return { sound: out, rows }
}
/** The sound between two samples, along a smooth curve through four. */
function read(x: Float32Array, p: number) {
  const i = Math.floor(p), f = p - i, a = x[i - 1], b = x[i], c = x[i + 1], d = x[i + 2]
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

/** A pipe that a key wakes, worked out once and kept. */
interface Voiced { tone: Tone; row: number; pace: number; gain: number; left: number; right: number; bright: number; flow: number; reed: boolean; late: number }
interface Sounding { v: Voiced; bank: Bank; at: number; wait: number; tag: string; div: number; going: boolean; swell: number; fade: number; low: number; age: number; tail: number; tailAt: number; gone: number }

export type Act =
  | { at: number; do: 'on'; div: DivisionId; key: number }
  | { at: number; do: 'off'; div: DivisionId; key: number }
  | { at: number; do: 'draw'; stops: string[]; couplers: number[]; tremble?: DivisionId[] }
  | { at: number; do: 'box'; open: number }

/** No more pipes than this at once. Past it the quietest dying ones are dropped. */
const MOST = 1100

/**
 * The organ itself: which pipes speak for the keys that are down and the stops that are drawn, on the wind there is.
 * It knows nothing of the browser, so the page, a worker and a test can all play it.
 */
export class Engine {
  private banks = new Map<Tone, Bank>()
  private known = new Map<string, Voiced[]>()
  private sounding: Sounding[] = []
  /** How many hands and couplers hold each key down, by division. */
  private down = new Map<string, number>()
  private drawn = new Set<string>()
  private coupled = new Set<number>()
  private shaking = new Set<DivisionId>()
  private queue: Act[] = []
  private next = 0
  private clock = 0
  private box = 1; private boxWanted = 1
  private sag = 0; private rush = 0
  private phase = 0
  private filters: { l: number; r: number }[] = []
  private mixL = new Float32Array(128); private mixR = new Float32Array(128)
  private o: OrganDesign | null = null
  private give = 0; private full = 1; private store = 1; private reach = 0.1; private aim = 0.1
  /** Set when the last note of a piece has been let go. */
  ended = false
  constructor(private rate: number) {}

  get pipes() { return this.sounding.length }
  /** How far the wind has fallen, from 0 to 1. */
  get wind() { return this.sag }

  /** What a player would see at the console. */
  shown() { return { keys: this.keysDown(), stops: [...this.drawn], couplers: [...this.coupled], box: this.boxWanted } }

  setBank(tone: Tone, b: Bank) { this.banks.set(tone, b); for (const [k, list] of this.known) if (list.some(v => v.tone === tone) || !list.length) this.known.delete(k); this.renew() }
  setOrgan(o: OrganDesign) {
    this.o = o; this.known.clear(); this.filters = o.divisions.map(() => ({ l: 0, r: 0 })); this.give = o.give
    this.full = Math.max(20, demand(o)); this.store = Math.max(1, supply(o)); this.reach = this.aim = this.fit(o)
    // Notes under the fingers go on, from the new pipes.
    this.renew()
  }
  draw(stops: string[], couplers: number[], tremble: DivisionId[] = []) {
    const held = this.fingers()
    this.drawn = new Set(stops); if (this.o) this.aim = this.fit(this.o); this.shaking = new Set(tremble); const was = this.coupled; this.coupled = new Set(couplers)
    if ([...was].sort().join() !== [...this.coupled].sort().join()) { this.down.clear(); for (const [k, n] of held) this.hold(k, n) }
    this.renew()
  }
  setBox(open: number) { this.boxWanted = Math.min(1, Math.max(0, open)) }

  /** Keys that fingers hold, without those that couplers pull down. */
  private touched = new Map<string, number>()
  private fingers() { return [...this.touched] }
  private hold(k: string, n: number) {
    const [div, key] = k.split(':'), add = (d: string, q: number) => { const at = `${d}:${q}`, v = (this.down.get(at) ?? 0) + n; if (v > 0) this.down.set(at, v); else this.down.delete(at); return at }
    const all = [add(div, Number(key))]
    // A coupler reaches the next keyboard, and through that one's own couplers no further, or two of them could go round for ever.
    for (const i of this.coupled) { const c = this.o?.couplers[i]; if (c && c.on === div) all.push(add(c.adds, Number(key) + (c.up ?? 0))) }
    return all
  }
  press(div: DivisionId, key: number) { const k = `${div}:${key}`; this.touched.set(k, (this.touched.get(k) ?? 0) + 1); for (const at of this.hold(k, 1)) this.wake(at) }
  lift(div: DivisionId, key: number) {
    const k = `${div}:${key}`, n = this.touched.get(k) ?? 0; if (!n) return
    if (n > 1) this.touched.set(k, n - 1); else this.touched.delete(k)
    for (const at of this.hold(k, -1)) if (!this.down.has(at)) this.release(at)
  }
  /** Lets every key go. */
  silence() { this.touched.clear(); this.down.clear(); for (const s of this.sounding) this.let(s) }

  /** Plays a list of acts, in order of time, in seconds from now. */
  play(acts: Act[]) { this.queue = acts; this.next = 0; this.clock = 0; this.ended = false }
  halt() { this.queue = []; this.next = 0; this.silence() }
  get time() { return this.clock / this.rate }

  private keysDown() { return [...this.down.keys()] }
  /** Brings what sounds into line with what is drawn. */
  private renew() { const down = new Set(this.keysDown()); for (const s of this.sounding) if (!s.going) { const [div, key, stop] = s.tag.split(':'); if (!down.has(`${div}:${key}`) || !this.drawn.has(stop)) this.let(s) } for (const k of down) this.wake(k) }
  private wake(at: string) {
    const o = this.o; if (!o) return
    const [id, k] = at.split(':'), key = Number(k), div = o.divisions.findIndex(d => d.id === id), d = o.divisions[div]; if (!d) return
    for (const s of d.stops) {
      if (!this.drawn.has(s.id)) continue
      const tag = `${at}:${s.id}`; if (this.sounding.some(q => q.tag === tag && !q.going)) continue
      for (const v of this.voicesOf(d, s, key)) {
        const bank = this.banks.get(v.tone); if (!bank) continue
        this.sounding.push({ v, bank, at: bank.rows[v.row].start, wait: Math.floor(v.late * this.rate), tag, div, going: false, swell: 1, fade: 0, low: 0, age: 0, tail: 0, tailAt: 0, gone: 0 })
      }
    }
    if (this.sounding.length > MOST) { const spare = this.sounding.filter(s => s.going).sort((a, b) => b.gone - a.gone).slice(0, this.sounding.length - MOST); const drop = new Set(spare); this.sounding = this.sounding.filter(s => !drop.has(s)).slice(0, MOST) }
  }
  private release(at: string) { for (const s of this.sounding) if (!s.going && s.tag.startsWith(`${at}:`)) this.let(s) }
  /** The pallet closes: the dying sound begins at the same point of the wave, or the join would click. */
  private let(s: Sounding) {
    if (s.going) return
    s.going = true; const r = s.bank.rows[s.v.row], x = s.bank.sound, wave = this.rate / r.hz
    if (s.wait > 0 || s.age < 0.004 * this.rate) { s.gone = 1e9; return }
    let best = -Infinity, off = 0; const span = Math.min(24, Math.max(8, Math.ceil(wave / 4)))
    for (let k = 0; k < 32; k++) { let c = 0; for (let j = 0; j < span; j++) c += read(x, s.at + (j / span) * wave * 1.5) * read(x, r.release + (k / 32) * wave + (j / span) * wave * 1.5); if (c > best) { best = c; off = (k / 32) * wave } }
    s.tailAt = r.release + off
    // A pipe let go before it has filled the room leaves less behind.
    s.tail = Math.min(1, 0.4 + s.age / this.rate / 0.5)
  }

  private voicesOf(d: Division, s: Stop, key: number): Voiced[] {
    const at = `${d.id}:${s.id}:${key}`, had = this.known.get(at); if (had) return had
    const o = this.o!, k = KINDS[s.kind] as Kind, set = settings(s), out: Voiced[] = [], bank = this.banks.get(k.tone); if (!bank) return []
    // C and its neighbours stand on opposite sides of the case, the deepest farthest out.
    const side = key % 2 ? 1 : -1, wide = side * Math.max(0.12, 0.62 - (key - d.from) * 0.009), warm = Math.max(0, 1 - Math.abs(key - 60) / 60)
    for (const r of pipesOf(d, s, key)) {
      const pure = rankHz(o, key, r.feet), top = bank.rows[bank.rows.length - 1].hz * 1.3; let hz = pure; while (hz > top) hz /= 2
      const p = pipe(s, pure, o.wind), copies = r.count > 1 ? 2 : 1, beats = k.beat ? [0, k.beat] : copies === 2 ? [-1.7, 1.9] : [0]
      // The voicer sets each stop to the room, and wind above or below the common 75 mm makes it louder or softer.
      const db = p.loud + 6 * Math.log2(o.wind / 75) * 0.5 + (r.count > 1 ? 10 * Math.log10(r.count) - 3 : 0) + (k.beat ? -3 : 0)
      beats.forEach((beat, i) => {
        const seed = chance(key * 131 + Math.round(r.feet * 64) * 17 + i * 7919 + s.id.length * 31 + s.id.charCodeAt(s.id.length - 1) * 101), row = bank.rows.reduce((b, q, j) => (Math.abs(Math.log(q.hz / hz)) < Math.abs(Math.log(bank.rows[b].hz / hz)) ? j : b), 0), pan = Math.max(-1, Math.min(1, wide + (seed() - 0.5) * 0.12)), a = ((pan + 1) * Math.PI) / 4
        // Narrow and low-cut pipes are brighter: what lies above the note grows or shrinks by about three quarters of a decibel for each half tone of width.
        const flue = k.family !== 'reed', bright = flue ? 10 ** ((-(set.scale - k.scale) * 0.75 + (set.voice - k.voice) * 9 + 3 * Math.log2(o.wind / 75)) / 20) : 10 ** ((3 * Math.log2(o.wind / 80)) / 20)
        out.push({ tone: k.tone, row, pace: (hz / bank.rows[row].hz) * 2 ** ((beat + (seed() - 0.5) * 2.4) / 1200), gain: 10 ** (db / 20) * bank.rows[row].gain * (1 + warm * 0), left: Math.cos(a) * Math.SQRT2, right: Math.sin(a) * Math.SQRT2, bright: Math.min(3, Math.max(0.2, bright)), flow: p.flow * r.count / beats.length, reed: !flue, late: 0.002 + seed() * 0.012 + (d.id === 'pedal' ? 0.006 : 0) })
      })
    }
    this.known.set(at, out); return out
  }

  /**
   * How loud the whole is made. A builder voices a small organ up and a great one down to suit the room, but only by half: the great
   * one is still the louder. Few stops are lifted a little against many, as an ear does that has grown used to the quiet. The top is
   * set so that a full organ in the echo of a great church stays below the ceiling of the sound.
   */
  private fit(o: OrganDesign) {
    let all = 1, some = 0
    for (const d of o.divisions) for (const s of d.stops) {
      const key = Math.min(d.to, Math.max(d.from, 60)); let e = 0
      for (const r of pipesOf(d, s, key)) e += r.count * 10 ** (pipe(s, rankHz(o, key, r.feet), o.wind).loud / 10)
      all += e; if (this.drawn.has(s.id)) some += e
    }
    return 0.125 * (all / 10) ** -0.25 * (some ? Math.max(0.003, Math.min(1, some / all)) ** -0.22 : 1)
  }

  private act(a: Act) { if (a.do === 'on') this.press(a.div, a.key); else if (a.do === 'off') this.lift(a.div, a.key); else if (a.do === 'draw') this.draw(a.stops, a.couplers, a.tremble); else this.setBox(a.open) }

  /** Fills one block of sound. */
  render(left: Float32Array, right: Float32Array) {
    const n = left.length; left.fill(0); right.fill(0)
    while (this.next < this.queue.length && this.queue[this.next].at * this.rate <= this.clock) { this.act(this.queue[this.next++]); if (this.next === this.queue.length) this.ended = true }
    this.clock += n
    const o = this.o; if (!o) return
    if (this.mixL.length !== n) { this.mixL = new Float32Array(n); this.mixR = new Float32Array(n) }
    // The wind falls as pipes draw on it, and the weight on the bellows swings a little before it settles.
    let drawnWind = 0; for (const s of this.sounding) if (!s.going) drawnWind += s.v.flow
    const dt = n / this.rate, want = Math.min(0.5, this.give * 0.24 * (drawnWind / this.full) + Math.max(0, drawnWind / this.store - 0.9) * 0.7), w = 2 * Math.PI * (2.1 + (1 - this.give) * 2.5)
    this.rush += (w * w * (want - this.sag) - 2 * (0.75 - this.give * 0.45) * w * this.rush) * dt; this.sag = Math.max(-0.05, Math.min(0.6, this.sag + this.rush * dt)); this.phase += 2 * Math.PI * 5.3 * dt; this.box += (this.boxWanted - this.box) * Math.min(1, dt * 6)
    const shake = Math.sin(this.phase), press = Math.sqrt(Math.max(0.2, 1 - this.sag))
    for (let di = 0; di < o.divisions.length; di++) {
      const d = o.divisions[di], L = this.mixL, R = this.mixR, tremble = this.shaking.has(d.id) ? shake : 0; let any = false; L.fill(0); R.fill(0)
      for (const s of this.sounding) {
        if (s.div !== di) continue
        any = true
        const { v } = s, r = s.bank.rows[v.row], x = s.bank.sound
        // Flue pipes go flat as the wind falls. Reeds hold their pitch, which is why a starved organ sounds sour.
        const pace = v.pace * (v.reed ? 1 - this.sag * 0.003 + tremble * 0.0012 : 1 - this.sag * 0.022 + tremble * 0.0035), gain = v.gain * press * (1 + tremble * 0.12), gl = gain * v.left, gr = gain * v.right, round = r.to - r.from
        // Splits off what lies above about twice the note, to be made brighter or duller.
        const cut = 1 - Math.exp((-2 * Math.PI * Math.min(9000, r.hz * v.pace * 1.6)) / this.rate), bright = v.bright, plain = Math.abs(bright - 1) < 0.03
        const step = 1 / (HANDOVER * this.rate)
        for (let i = 0; i < n; i++) {
          if (s.wait > 0) { s.wait--; continue }
          let y = 0
          if (s.fade < 1) { y = read(x, s.at); s.at += pace; if (s.at >= r.to) s.at -= round; s.age++ }
          if (s.going) { if (s.tailAt >= r.end - 4) { s.gone = 1e9; break } y = y * (1 - s.fade) + read(x, s.tailAt) * s.fade * s.tail; s.tailAt += pace; s.fade = Math.min(1, s.fade + step); s.gone++ }
          if (!plain) { s.low += (y - s.low) * cut; y = s.low + (y - s.low) * bright }
          L[i] += y * gl; R[i] += y * gr
        }
      }
      if (!any && !d.boxed) continue
      if (d.boxed) {
        // Closed shutters take some 13 dB from what lies above 400 Hz, and little from the bass.
        const f = this.filters[di], c = 1 - Math.exp((-2 * Math.PI * 400) / this.rate), low = 10 ** ((-5 * (1 - this.box)) / 20), high = 10 ** ((-14 * (1 - this.box)) / 20)
        for (let i = 0; i < n; i++) { f.l += (L[i] - f.l) * c; f.r += (R[i] - f.r) * c; left[i] += f.l * low + (L[i] - f.l) * high; right[i] += f.r * low + (R[i] - f.r) * high }
      } else for (let i = 0; i < n; i++) { left[i] += L[i]; right[i] += R[i] }
    }
    const ease = 1 - Math.exp(-1 / (0.2 * this.rate))
    for (let i = 0; i < n; i++) { this.reach += (this.aim - this.reach) * ease; left[i] *= this.reach; right[i] *= this.reach }
    if (this.sounding.some(s => s.gone >= 1e9)) this.sounding = this.sounding.filter(s => s.gone < 1e9)
  }
}
const HANDOVER = 0.016
function chance(seed: number) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
