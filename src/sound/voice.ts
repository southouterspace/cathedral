import { pitch, sing, stressed, type Chant, type Line } from './chants'
import { cents, chance, db, pan, stereo, wander, type Phrase } from './dsp'
import { word, type Consonant, type Sounds, type Vowel } from './latin'

/** Where the throat and mouth ring: pitch, strength and width of five resonances. */
type Shape = { f: number[]; a: number[]; w: number[] }
const shape = (f: number[], a: number[], w: number[]): Shape => ({ f, a: a.map(db), w })
/** Sung vowels of a bass and a tenor, from the tables published with Csound. The top is held back, as in quiet singing. */
const BASS: Record<Vowel, Shape> = {
  a: shape([600, 1040, 2250, 2450, 2750], [0, -7, -13, -14, -24], [60, 70, 110, 120, 130]),
  e: shape([400, 1620, 2400, 2800, 3100], [0, -12, -13, -16, -23], [40, 80, 100, 120, 120]),
  i: shape([250, 1750, 2600, 3050, 3340], [0, -24, -20, -25, -32], [60, 90, 100, 120, 120]),
  o: shape([400, 750, 2400, 2600, 2900], [0, -11, -24, -24, -40], [40, 80, 100, 120, 120]),
  u: shape([350, 600, 2400, 2675, 2950], [0, -20, -34, -31, -38], [40, 80, 100, 120, 120]),
}
const TENOR: Record<Vowel, Shape> = {
  a: shape([650, 1080, 2650, 2900, 3250], [0, -6, -12, -13, -26], [80, 90, 120, 130, 140]),
  e: shape([400, 1700, 2600, 3200, 3580], [0, -14, -16, -19, -25], [70, 80, 100, 120, 120]),
  i: shape([290, 1870, 2800, 3250, 3540], [0, -17, -22, -25, -34], [40, 90, 100, 120, 120]),
  o: shape([400, 800, 2600, 2800, 3000], [0, -10, -17, -17, -30], [40, 80, 100, 120, 120]),
  u: shape([350, 600, 2700, 2900, 3300], [0, -20, -22, -20, -30], [40, 60, 100, 120, 120]),
}

/** `voice` is how much of the singing tone is left, `hiss` the breath noise, around `at` hertz. */
interface Say { secs: number; voice: number; hiss: number; at: number; like?: Shape; vowel?: Vowel; shut?: number }
const HUM = shape([260, 1050, 2200, 2800, 3300], [0, -24, -28, -36, -44], [70, 130, 150, 180, 200])
const NOSE = shape([260, 1500, 2500, 3000, 3500], [0, -25, -28, -36, -44], [70, 130, 150, 180, 200])
const EL = shape([340, 1150, 2600, 3000, 3400], [0, -15, -24, -30, -38], [60, 100, 130, 150, 160])
const AR = shape([420, 1300, 1900, 2700, 3300], [0, -12, -18, -28, -36], [80, 110, 140, 160, 170])
const VEE = shape([280, 1100, 2300, 2900, 3300], [0, -18, -28, -34, -40], [80, 130, 160, 180, 200])
const SAY: Record<Consonant, Say> = {
  m: { secs: 0.085, voice: 0.5, hiss: 0, at: 1000, like: HUM }, n: { secs: 0.075, voice: 0.5, hiss: 0, at: 1000, like: NOSE },
  l: { secs: 0.065, voice: 0.62, hiss: 0, at: 1000, like: EL }, r: { secs: 0.042, voice: 0.38, hiss: 0.004, at: 2000, like: AR },
  v: { secs: 0.06, voice: 0.4, hiss: 0.012, at: 3500, like: VEE }, f: { secs: 0.085, voice: 0, hiss: 0.022, at: 3800 },
  s: { secs: 0.1, voice: 0, hiss: 0.045, at: 5600 }, sh: { secs: 0.09, voice: 0, hiss: 0.05, at: 3000 },
  t: { secs: 0.06, voice: 0, hiss: 0.05, at: 3900, shut: 0.7 }, k: { secs: 0.065, voice: 0, hiss: 0.05, at: 1900, shut: 0.7 }, p: { secs: 0.06, voice: 0, hiss: 0.035, at: 900, shut: 0.75 },
  d: { secs: 0.05, voice: 0.16, hiss: 0.02, at: 3300, like: VEE, shut: 0.75 }, g: { secs: 0.05, voice: 0.16, hiss: 0.02, at: 1700, like: VEE, shut: 0.75 }, b: { secs: 0.05, voice: 0.16, hiss: 0.014, at: 800, like: VEE, shut: 0.8 },
  y: { secs: 0.06, voice: 0.85, hiss: 0, at: 2000, vowel: 'i' }, w: { secs: 0.06, voice: 0.8, hiss: 0, at: 700, vowel: 'u' },
}

interface Span { from: number; to: number; voice: number; hiss: number; at: number; like?: Shape; vowel?: Vowel }
const LEAD = 0.35, TAIL = 0.5

/** Lays the sounds against the notes. A vowel lands on its note, and its consonants come just before. */
function score(line: Line, notes: { at: number; dur: number; syllable: number }[]): Span[] {
  const said: Sounds[] = []; let w: string[] = []
  for (const s of line.syllables) { w.push(s.text); if (s.ends) { said.push(...word(w)); w = [] } }
  if (w.length) said.push(...word(w))
  const starts = said.map((_, i) => notes.find(n => n.syllable === i)!.at), end = notes.at(-1)!.at + notes.at(-1)!.dur, out: Span[] = []
  const put = (c: Consonant, from: number, secs: number) => {
    const s = SAY[c]
    if (!s.shut) { out.push({ ...s, from, to: from + secs }); return }
    out.push({ ...s, hiss: 0, from, to: from + secs * s.shut }, { ...s, from: from + secs * s.shut, to: from + secs })
  }
  const span = (cs: Consonant[]) => cs.reduce((t, c) => t + SAY[c].secs, 0)
  said.forEach((s, i) => {
    let t = starts[i] - span(s.onset)
    for (const c of s.onset) { put(c, t, SAY[c].secs); t += SAY[c].secs }
    const next = i + 1 < said.length ? starts[i + 1] - span(said[i + 1].onset) : end + 0.05, close = next - span(s.coda)
    s.vowels.forEach((v, k) => {
      const n = s.vowels.length, turn = (j: number) => (j === 0 ? starts[i] : close - Math.min(0.16, (close - starts[i]) * 0.3) * (n - j))
      out.push({ from: turn(k), to: k === n - 1 ? close : turn(k + 1), voice: 1, hiss: 0, at: 1500, vowel: v })
    })
    t = close
    for (const c of s.coda) { put(c, t, SAY[c].secs); t += SAY[c].secs }
  })
  return out
}

export type Choir = 'cantors' | 'left' | 'right' | 'men' | 'all'
interface Singer { bass: number; size: number; pan: number; detune: number; late: number; level: number; octave: number; seed: number }
/** Eight men who face each other across the choir, and four boys of the cathedral school. */
export const SINGERS: Singer[] = [
  [1, 0.97, -0.62, -4, 0.004, 1], [0.8, 1.0, -0.42, 3, -0.006, 0.9], [0.25, 1.03, -0.3, 6, 0.01, 0.85], [0, 0.99, -0.78, -2, -0.002, 0.8],
  [1, 1.0, 0.6, 2, 0.007, 1], [0.7, 0.96, 0.4, -5, -0.004, 0.9], [0.3, 1.04, 0.28, 4, 0.002, 0.85], [0, 1.02, 0.76, -3, 0.012, 0.8],
  [0, 1.17, -0.5, 4, 0.008, 0.3], [0, 1.2, -0.25, -5, -0.004, 0.27], [0, 1.18, 0.3, -2, 0.011, 0.3], [0, 1.21, 0.55, 6, 0.0, 0.27],
].map(([bass, size, p, detune, late, level], i) => ({ bass, size, pan: p, detune, late, level, octave: i < 8 ? 1 : 2, seed: i + 1 }))
const WHO: Record<Choir, number[]> = { cantors: [1, 6], left: [0, 1, 2, 3], right: [4, 5, 6, 7], men: [0, 1, 2, 3, 4, 5, 6, 7], all: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }

const BLOCK = 96, TABLE = 2048
/** One turn of the vocal cords: a sharp pulse with every overtone the pitch leaves room for. */
function cords(top: number, rate: number) {
  const n = Math.max(6, Math.floor(Math.min(6500, rate * 0.42) / top)), t = new Float32Array(TABLE + 1)
  let power = 0
  for (let k = 1; k <= n; k++) {
    const a = 1 / Math.sqrt(1 + ((k * top) / 2600) ** 2); power += a * a / 2
    for (let i = 0; i <= TABLE; i++) t[i] += a * Math.cos((2 * Math.PI * k * i) / TABLE)
  }
  return { t, scale: 1 / Math.sqrt(power) }
}

/** One line of a chant sung in unison. Every singer has a throat, a place and small faults of their own. */
export function chantLine(chant: Pick<Chant, 'clef' | 'doh'>, line: Line, choir: Choir, rate: number, seed = 1): Phrase {
  const { notes, length, rest } = sing(line), spans = score(line, notes), who = WHO[choir].map(i => SINGERS[i])
  const out = stereo(LEAD + length + TAIL, rate), total = out.left.length, blocks = Math.ceil(total / BLOCK)
  const end = notes.at(-1)!.at + notes.at(-1)!.dur, even = 0.115 / Math.sqrt(who.reduce((s, v) => s + v.level ** 2, 0))
  // The line swells towards its highest note and settles at the close.
  const peak = notes.reduce((b, n) => (n.step > b.step ? n : b)), arc = (t: number) => { const p = Math.min(end * 0.7, Math.max(end * 0.3, peak.at)); return 0.78 + 0.22 * Math.cos((Math.min(1, Math.abs(t - p) / (t < p ? p + 0.3 : end - p + 0.3)) * Math.PI) / 2) }
  for (const s of who) {
    const c = chance(s.seed * 977 + seed * 131), drift = wander(c, 1.3), wobble = wander(c, 9), swell = wander(c, 0.8), rateV = 4.7 + c.next() * 0.9, depth = 7 + c.next() * 9, phaseV = c.next() * 6.28
    const shift = notes.map(() => s.late + c.bell() * 0.014), hz = notes.map(n => chant.doh * pitch(n.step, n.flat) * s.octave)
    const { t: table, scale } = cords(Math.max(...hz) * 1.02, rate), [gl, gr] = pan(s.pan * 0.8), gain = even * s.level * scale
    const lag = Math.floor(c.next() * 0.004 * rate), y1 = new Float64Array(5), y2 = new Float64Array(5), a1 = new Float64Array(5), a2 = new Float64Array(5), g = new Float64Array(5)
    const f = new Float64Array(5), a = new Float64Array(5), w = new Float64Array(5)
    let phase = c.next(), voice = 0, hiss = 0, hissAt = 3000, n1 = 0, n2 = 0, note = 0, span = 0, set = false, x1 = 0, x2 = 0, lastVoice = 0, lastHiss = 0
    const k = 1 - Math.exp(-BLOCK / rate / 0.016), kv = 1 - Math.exp(-BLOCK / rate / 0.009)
    for (let b = 0; b < blocks; b++) {
      const t = (b * BLOCK) / rate - LEAD - s.late
      while (span < spans.length - 1 && t >= spans[span + 1].from) span++
      const now = spans[span], open = t >= now.from && t < now.to, on = open || (t >= now.from && span < spans.length - 1)
      const vowel = now.vowel, target = (i: number, key: 'f' | 'a' | 'w') => now.like ? now.like[key][i] : vowel ? BASS[vowel][key][i] * s.bass + TENOR[vowel][key][i] * (1 - s.bass) : null
      // The pitch slides quickly between notes instead of stepping, as a throat does.
      while (note < notes.length - 1 && t >= notes[note + 1].at + shift[note + 1] + 0.035) note++
      let p = hz[note]
      const into = note < notes.length - 1 ? t - (notes[note + 1].at + shift[note + 1] - 0.045) : -1
      if (into > 0) { const u = Math.min(1, into / 0.08), e = u * u * (3 - 2 * u); p = hz[note] * (hz[note + 1] / hz[note]) ** e }
      const held = Math.max(0, t - notes[note].at), v = Math.min(1, Math.max(0, held - 0.3) / 0.6)
      const start = Math.min(1, Math.max(0, t + 0.05) / 0.12)
      p *= cents(s.detune + drift(t + LEAD) * 7 + wobble(t + LEAD) * 2.5 + Math.sin(6.2832 * rateV * t + phaseV) * depth * v - 28 * (1 - start) ** 2)
      for (let i = 0; i < 5; i++) {
        const tf = target(i, 'f'), ta = target(i, 'a'), tw = target(i, 'w')
        if (tf !== null) { const F = tf * s.size; if (!set) { f[i] = F; a[i] = ta!; w[i] = tw! } else { f[i] += (F - f[i]) * k; a[i] += (ta! - a[i]) * k; w[i] += (tw! - w[i]) * k } }
        // Singers open the mouth so that the lowest resonance never falls below the note.
        const F = i === 0 ? Math.max(f[0], p * 1.02) : f[i], r = Math.exp((-Math.PI * Math.max(i ? 80 : 70, w[i]) * 1.25) / rate), turn = (2 * Math.PI * F) / rate
        a1[i] = 2 * r * Math.cos(turn); a2[i] = -r * r; g[i] = a[i] * (1 - r) * (i & 1 ? -1 : 1) * (i ? 1 : 2 * Math.sin(turn))
      }
      set = true
      const stress = line.syllables[notes[note].syllable]
      const fall = t > end - 0.35 ? Math.max(0, 1 - ((t - end + 0.35) / 0.42)) ** 0.8 : 1
      const want = on ? now.voice * arc(t) * fall * (stressed(stress.text) ? 1.1 : 1) * (1 + 0.07 * swell(t + LEAD)) : 0
      voice += (want - voice) * (want > voice && b * BLOCK < (LEAD + 0.2) * rate ? kv * 0.35 : kv); hiss += ((on ? now.hiss : 0) - hiss) * kv; hissAt = on ? now.at : hissAt
      const q = Math.exp((-Math.PI * hissAt * 0.5) / rate), h1 = 2 * q * Math.cos((2 * Math.PI * hissAt) / rate), h2 = -q * q, hg = (1 - q) * 1.4 * Math.sqrt(8 / who.length) * s.level
      const dp = p / rate, base = b * BLOCK
      for (let j = 0; j < BLOCK; j++) {
        const at = base + j + lag; if (at >= total) break
        const m = j / BLOCK, vo = lastVoice + (voice - lastVoice) * m, hi = lastHiss + (hiss - lastHiss) * m
        phase += dp; if (phase >= 1) phase -= 1
        const q0 = phase * TABLE, q1 = q0 | 0, noise = c.next() * 2 - 1
        const x = (table[q1] + (table[q1 + 1] - table[q1]) * (q0 - q1)) * gain * vo + noise * 0.0045 * vo * even * s.level
        let y = 0
        // The lowest resonance keeps the body of the note, and the others ring only near their own pitch.
        for (let i = 0; i < 5; i++) { const z = (i ? x - x2 : x) * g[i] + a1[i] * y1[i] + a2[i] * y2[i]; y2[i] = y1[i]; y1[i] = z; y += z }
        x2 = x1; x1 = x
        const n = noise * hg + h1 * n1 + h2 * n2; n2 = n1; n1 = n
        y = y * 4 + n * hi * even * 9
        out.left[at] += y * gl; out.right[at] += y * gr
      }
      lastVoice = voice; lastHiss = hiss
    }
  }
  return { ...out, length: length + rest }
}

/** Who sings a line: two cantors begin, the two sides of the choir answer each other, and all join at the end. */
export function choirFor(verse: number, verses: number, line: number): Choir {
  if (verse === 0 && line === 0) return 'cantors'
  if (verse === verses - 1) return 'all'
  return verse === 0 ? 'men' : verse % 2 ? 'left' : 'right'
}
export const LEAD_IN = LEAD
