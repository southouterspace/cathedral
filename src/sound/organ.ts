import { interval, pitch, sing, type Chant, type Line } from './chants'
import { cents, chance, db, pan, stereo, wander, type Phrase } from './dsp'

/**
 * A great organ of about 1350. It had no stops to draw: one key sounded a whole block of open metal pipes in octaves and
 * fifths. A small organ of stopped pipes answers it, and long bass pipes hold the drone.
 */
export type Rank = 'small' | 'great' | 'drone'
interface Pipes { ratio: number; level: number; tone: number[]; off: number }
/** Strength of each overtone in the pipe's own sound. A stopped pipe is nearly all odd ones. */
const OPEN = [1, 0.5, 0.3, 0.16, 0.1, 0.06, 0.035, 0.02], WIDE = [1, 0.22, 0.09, 0.04], STOPPED = [1, 0.03, 0.16, 0.012, 0.045]
const RANKS: Record<Rank, Pipes[]> = {
  small: [{ ratio: 1, level: 1, tone: STOPPED, off: 0 }, { ratio: 1, level: 0.4, tone: OPEN, off: 1.6 }, { ratio: 2, level: 0.34, tone: WIDE, off: -1.2 }],
  great: [
    { ratio: 1, level: 1, tone: OPEN, off: 0 }, { ratio: 1, level: 0.7, tone: WIDE, off: 1.8 }, { ratio: 2, level: 0.6, tone: OPEN, off: -1 }, { ratio: 2, level: 0.35, tone: OPEN, off: 1.7 },
    { ratio: 3, level: 0.27, tone: OPEN, off: 0.8 }, { ratio: 4, level: 0.3, tone: OPEN, off: -1.4 }, { ratio: 6, level: 0.13, tone: OPEN, off: 1.1 }, { ratio: 8, level: 0.11, tone: OPEN, off: -0.7 },
  ],
  drone: [{ ratio: 1, level: 1, tone: [1, 0.35, 0.2, 0.1, 0.05], off: 0 }, { ratio: 2, level: 0.5, tone: WIDE, off: 1.1 }, { ratio: 3, level: 0.12, tone: WIDE, off: 0 }],
}

export interface Key { hz: number; at: number; dur: number; rank: Rank; level: number }

const BLOCK = 128
/** Sounds a set of keys. Every pipe has its own attack, a breath of wind as it speaks, and its share of an unsteady bellows. */
export function pipes(keys: Key[], length: number, rate: number, seed = 1) {
  const out = stereo(length, rate), total = out.left.length, c = chance(seed * 7919), bellows = wander(c, 0.9), flutter = wander(c, 5)
  const wind = (t: number) => bellows(t) * 0.7 + flutter(t) * 0.3
  for (const key of keys) for (const [r, p] of RANKS[key.rank].entries()) {
    const hz = key.hz * p.ratio
    // The highest pipes were never made smaller than this: such ranks fall back an octave.
    const f0 = hz > 3400 ? hz / 2 : hz
    // The same pipe always stands in the same place and speaks in the same way.
    const own = chance(Math.round(f0 * 7) + r * 101), [gl, gr] = pan(own.spread() * 0.55), slow = 0.018 + 0.05 * Math.min(1.6, 120 / f0) + own.next() * 0.01, tune = cents(p.off + own.spread() * 0.9)
    const start = Math.max(0, Math.floor((key.at + own.next() * 0.012) * rate)), stop = Math.floor((key.at + key.dur) * rate), last = Math.min(total, stop + Math.floor(0.5 * rate))
    const g = key.level * p.level
    p.tone.forEach((strength, h) => {
      const f = f0 * tune * (h + 1); if (f > Math.min(7500, rate * 0.45)) return
      const up = 1 - Math.exp(-1 / (rate * slow * (h === 0 ? 1 : h === 1 ? 0.55 : 0.8))), down = 1 - Math.exp(-1 / (rate * (0.03 + 9 / f0)))
      let re = Math.cos(own.next() * 6.28), im = Math.sqrt(1 - re * re), env = 0
      for (let i = start; i < last;) {
        const u = wind(i / rate), th = (2 * Math.PI * f * cents(u * 1.8)) / rate, cs = Math.cos(th), sn = Math.sin(th), amp = g * strength * (1 + u * 0.03 * (h + 1))
        const until = Math.min(last, i + BLOCK)
        // The rotation is pulled back to length once a block, or it would creep.
        const fix = 1.5 - 0.5 * (re * re + im * im); re *= fix; im *= fix
        for (; i < until; i++) {
          env += i < stop ? (1 - env) * up : -env * down
          const n = re * cs - im * sn; im = re * sn + im * cs; re = n
          const y = im * env * amp; out.left[i] += y * gl; out.right[i] += y * gr
        }
      }
    })
    // Wind across the lip before the note settles, then a trace of it throughout.
    const q = Math.exp((-Math.PI * f0 * 0.6) / rate), b1 = 2 * q * Math.cos((2 * Math.PI * Math.min(f0 * 2.6, rate * 0.4)) / rate), b2 = -q * q, scale = (1 - q) * g * 0.5
    let n1 = 0, n2 = 0, puff = 1; const settle = Math.exp(-1 / (rate * slow * 0.9)), up = 1 / (0.006 * rate)
    for (let i = start; i < Math.min(stop, last); i++) {
      puff *= settle
      const n = own.spread() * scale + b1 * n1 + b2 * n2; n2 = n1; n1 = n
      const y = n * (puff * 0.55 + 0.02) * Math.min(1, (i - start) * up) * Math.min(1, (stop - i) * up); out.left[i] += y * gl; out.right[i] += y * gr
    }
  }
  return out
}

interface Tone { step: number; flat: boolean }
const hzOf = (doh: number, t: Tone) => doh * pitch(t.step, t.flat)
/** The pure consonances of the time: unison, fourth, fifth, octave and their compounds. */
const PURE = [0, 498.04, 701.96, 1200, 1698.04, 1901.96]
export const pure = (low: number, high: number) => { const c = interval(low, high); return PURE.some(p => Math.abs(p - c) < 3) }

/** The voice above a held chant, in the manner of the organum sung at Notre-Dame: free runs that always meet the chant on a pure consonance. */
export function discant(tenor: Tone[], seed: number, count: (i: number) => number): Tone[][] {
  const c = chance(seed * 53), flat = tenor.some(t => t.flat), tone = (step: number): Tone => ({ step, flat: flat && ((step % 7) + 7) % 7 === 6 })
  const meets = tenor.map(t => [3, 4, 7, 10, 11].map(d => tone(t.step + d)).filter(u => pure(pitch(t.step, t.flat), pitch(u.step, u.flat))))
  const goals: Tone[] = []
  tenor.forEach((t, i) => {
    const was = goals.at(-1)?.step ?? t.step + 7, moved = i ? t.step - tenor[i - 1].step : 0, last = i === tenor.length - 1
    const cost = (u: Tone) => Math.abs(u.step - was) + (Math.sign(u.step - was) === Math.sign(moved) && moved ? 1.2 : 0) + (last && u.step - t.step !== 7 ? 2.5 : 0) + Math.abs(u.step - t.step - 7) * 0.25 + c.next() * 1.1
    goals.push(meets[i].reduce((a, b) => (cost(b) < cost(a) ? b : a)))
  })
  return tenor.map((_, i) => {
    const from = goals[i], to = goals[i + 1], n = count(i), run = [from]
    if (!to) return run
    // Wander by step and turn for home in time to arrive.
    let s = from.step, way = to.step > s ? 1 : to.step < s ? -1 : c.next() < 0.6 ? 1 : -1
    for (let k = 1; k < n; k++) {
      const left = n - k, gap = to.step - s
      if (Math.abs(gap) >= left) way = Math.sign(gap) || way
      else if (s - from.step >= 3 || (c.next() < 0.28 && s - from.step > -2)) way = -1
      else if (s - from.step <= -2 || c.next() < 0.28) way = 1
      s += way; run.push(tone(s))
    }
    return run
  })
}

/** Which held bass note rubs least against a phrase. */
export function droneFor(doh: number, line: Line) {
  const notes = line.syllables.flatMap(s => s.notes), end = notes.at(-1)!
  const rub = (d: Tone) => notes.reduce((t, n) => { const c = ((interval(hzOf(doh, d), hzOf(doh, n)) % 1200) + 1200) % 1200; return t + n.beats * (Math.min(c, 1200 - c) < 20 ? 0 : Math.abs(c - 702) < 20 ? 0.2 : Math.min(c, 1200 - c) < 130 || Math.abs(c - 600) < 40 ? 3 : 1) }, 0)
  const choices: Tone[] = [end, { step: end.step - 4, flat: false }, ...notes].filter(d => !d.flat && (d === end || pure(1, pitch(end.step - d.step + (((d.step % 7) + 7) % 7), end.flat) / pitch(((d.step % 7) + 7) % 7)) || d.step === end.step))
  const best = choices.reduce((a, b) => (rub(b) + (b.step === end.step ? 0 : 2) < rub(a) + (a.step === end.step ? 0 : 2) ? b : a))
  let hz = hzOf(doh, best); while (hz > 92) hz /= 2; while (hz < 46) hz *= 2
  return hz
}

export type Manner = 'chorale' | 'organum' | 'plenum'
/** Sets one line of a chant for the organ. */
export function setting(chant: Pick<Chant, 'doh'>, line: Line, manner: Manner, seed: number): { keys: Key[]; length: number } {
  const doh = chant.doh, keys: Key[] = [], drone = droneFor(doh, line)
  if (manner === 'organum') {
    // The chant is stretched into long notes under a moving voice.
    const tenor = line.syllables.flatMap(s => s.notes.map(n => ({ ...n }))), size = tenor.map((n, i) => (i === tenor.length - 1 ? 1 : n.beats > 1 ? 8 : 5 + ((seed + i) % 2)))
    const runs = discant(tenor, seed, i => size[i]); let at = 0
    tenor.forEach((t, i) => {
      const last = i === tenor.length - 1, beat = 0.33 * (i === tenor.length - 2 ? 1.18 : 1)
      // Long and short in turn, the first of the rhythmic modes, softened almost to speech.
      const long = runs[i].map((_, k) => beat * (k % 2 ? 0.86 : 1.14)); long[long.length - 1] += beat * 0.2
      const span = last ? 3.4 : long.reduce((a, b) => a + b, 0)
      keys.push({ hz: hzOf(doh, t), at, dur: span - 0.05, rank: 'great', level: 0.42 })
      let k = at; runs[i].forEach((u, j) => { const d = last ? span : long[j]; keys.push({ hz: hzOf(doh, u), at: k, dur: d - 0.02, rank: 'small', level: 0.62 }); k += d })
      at += span
    })
    keys.push({ hz: drone, at: 0, dur: at - 0.05, rank: 'drone', level: 0.34 })
    return { keys, length: at + 0.9 }
  }
  const { notes, length, rest } = sing(line, manner === 'plenum' ? 0.74 : 0.62), rank: Rank = manner === 'plenum' ? 'great' : 'small'
  for (const [i, n] of notes.entries()) {
    const dur = n.dur - (i === notes.length - 1 ? 0 : 0.035), low = hzOf(doh, n), v = manner === 'plenum' ? 0.6 : 0.85
    keys.push({ hz: low, at: n.at, dur, rank, level: v }, { hz: low * 2, at: n.at, dur, rank, level: v * 0.55 })
    // A fifth goes along with the chant wherever it is pure, and rests where it would be a tritone.
    const up = { step: n.step + 4, flat: false }
    if (pure(low, hzOf(doh, up))) keys.push({ hz: hzOf(doh, up), at: n.at, dur, rank, level: v * 0.5 })
  }
  keys.push({ hz: drone, at: 0, dur: length, rank: 'drone', level: manner === 'plenum' ? 0.75 : 0.3 })
  if (manner === 'plenum') keys.push({ hz: drone * 2, at: 0, dur: length, rank: 'great', level: 0.3 })
  return { keys, length: length + rest }
}

export function organLine(chant: Pick<Chant, 'doh'>, line: Line, manner: Manner, rate: number, seed = 1): Phrase {
  const s = setting(chant, line, manner, seed), out = pipes(s.keys, s.length + 0.8, rate, seed), g = db(-17)
  for (const x of [out.left, out.right]) for (let i = 0; i < x.length; i++) x[i] *= g
  return { ...out, length: s.length }
}

/** Quiet first, then organum, and the whole block of pipes for the last verse. */
export const mannerFor = (verse: number, verses: number): Manner => (verse === verses - 1 ? 'plenum' : verse % 2 ? 'organum' : 'chorale')
