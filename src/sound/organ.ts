import { interval, pitch, sing, type Chant, type Line } from './chants'
import { cents, chance, db, pan, stereo, type Phrase } from './dsp'
import ORGAN from './recorded/organ.json'

/**
 * A great organ of about 1350. It had no stops to draw: one key sounded a whole block of open metal pipes in octaves and
 * fifths, with a mixture above them. A small organ of flutes answers it, and long bass pipes hold the drone. Every pipe
 * is a recording of a real one, from the baroque organ of Norrfjärden church in Sweden (see recordings.ts).
 */
export type Rank = 'small' | 'great' | 'drone'
export type Stop = keyof typeof ORGAN
const RANKS: Record<Rank, { stop: Stop; ratio: number; level: number }[]> = {
  small: [{ stop: 'RpFl8', ratio: 1, level: 1 }, { stop: 'RpFl4', ratio: 2, level: 0.45 }],
  great: [{ stop: 'HvP8', ratio: 1, level: 1 }, { stop: 'HvO4', ratio: 2, level: 0.75 }, { stop: 'HvQ3', ratio: 3, level: 0.36 }, { stop: 'HvO2', ratio: 4, level: 0.42 }, { stop: 'HvMix', ratio: 1, level: 0.5 }],
  drone: [{ stop: 'PedUb16', ratio: 1, level: 1 }, { stop: 'HvP8', ratio: 2, level: 0.35 }],
}

export interface Key { hz: number; at: number; dur: number; rank: Rank; level: number }

/** One recorded pipe, with places counted in samples of the whole recording. */
interface Pipe { hz: number; start: number; from: number; to: number; release: number; gain: number }
export interface Bank { sound: Int16Array; stops: Record<Stop, Pipe[]> }
/** Seconds of dying sound kept for each pipe, and the overlaps that hide the joins. */
const RELEASE = 0.62, WELD = 0.03, HANDOVER = 0.014

/** Lays out the recording for playing. `zero` is the sample where the recording's own clock starts. */
export function stock(sound: Float32Array, zero: number, rate: number): Bank {
  const at = (t: number) => zero + t * rate, out = new Int16Array(sound.length); for (let i = 0; i < sound.length; i++) out[i] = Math.max(-1, Math.min(1, sound[i])) * 32767
  const stops = Object.fromEntries(Object.entries(ORGAN).map(([k, rows]) => [k, rows.map(([hz, start, from, to, release, gain]) => ({ hz, start: at(start), from: at(from), to: at(to), release: at(release), gain: gain / 32767 }))])) as Bank['stops']
  // The end of each held stretch is melted into what comes before its beginning, so that it can go round without a seam.
  for (const p of Object.values(stops).flat()) {
    const n = Math.floor(WELD * rate), end = Math.ceil(p.to), round = p.to - p.from
    for (let i = end - n; i <= end + 2 && i < out.length; i++) { const u = Math.min(1, (i - end + n) / n); out[i] = out[i] * (1 - u) + read4(out, i - round) * u }
  }
  return { sound: out, stops }
}

/** The sound between two samples, along a smooth curve through four. */
function read4(x: Int16Array, p: number) {
  const i = Math.floor(p), f = p - i, a = x[i - 1], b = x[i], c = x[i + 1], d = x[i + 2]
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

/** Sounds a set of keys. A key between two recorded pipes borrows the nearer one, a little faster or slower. */
export function pipes(keys: Key[], length: number, rate: number, bank: Bank) {
  const out = stereo(length, rate), total = out.left.length, x = bank.sound
  for (const key of keys) for (const [r, p] of RANKS[key.rank].entries()) {
    const row = bank.stops[p.stop], top = row.at(-1)!.hz * 1.35, hz = key.hz * p.ratio > top ? (key.hz * p.ratio) / 2 : key.hz * p.ratio
    const pipe = row.reduce((a, b) => (Math.abs(Math.log(b.hz / hz)) < Math.abs(Math.log(a.hz / hz)) ? b : a))
    // The same pipe always stands in the same place, and no two are tuned quite alike.
    const own = chance(Math.round(hz * 7) + r * 101), [gl, gr] = pan(own.spread() * (hz < 180 ? 0.12 : 0.45)), pace = (hz / pipe.hz) * cents(own.spread() * 1.5), g = key.level * p.level * pipe.gain
    const start = Math.max(0, Math.floor((key.at + own.next() * 0.012) * rate)), stop = Math.min(total, Math.floor((key.at + key.dur) * rate)), fade = Math.floor(HANDOVER * rate), round = pipe.to - pipe.from
    let at = pipe.start
    const put = (i: number, y: number) => { out.left[i] += y * gl; out.right[i] += y * gr }
    for (let i = start; i < stop; i++) { put(i, read4(x, at) * g); at += pace; if (at >= pipe.to) at -= round }
    // The key is let go. The dying sound begins at the same point of the wave, or the join would click.
    let best = -Infinity, off = 0; const wave = rate / pipe.hz
    for (let k = 0; k < 48; k++) { let s = 0; for (let j = 0; j < 40; j++) s += read4(x, at + (j / 40) * wave * 2) * read4(x, pipe.release + (k / 48) * wave + (j / 40) * wave * 2); if (s > best) { best = s; off = (k / 48) * wave } }
    // A pipe let go before it has filled the room leaves less behind.
    const full = Math.min(1, 0.35 + (stop - start) / rate / 0.4)
    let dying = pipe.release + off; const last = Math.min(total, stop + Math.floor((RELEASE - wave / rate - 0.01) * rate / pace))
    for (let i = stop; i < last; i++) { const u = Math.min(1, (i - stop) / fade); put(i, (read4(x, dying) * u * full + (u < 1 ? read4(x, at) * (1 - u) : 0)) * g); dying += pace; at += pace; if (at >= pipe.to) at -= round }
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

export function organLine(chant: Pick<Chant, 'doh'>, line: Line, manner: Manner, rate: number, bank: Bank, seed = 1): Phrase {
  const s = setting(chant, line, manner, seed), out = pipes(s.keys, s.length + 0.8, rate, bank), g = db(-11)
  for (const x of [out.left, out.right]) for (let i = 0; i < x.length; i++) x[i] *= g
  return { ...out, length: s.length }
}

/** Quiet first, then organum, and the whole block of pipes for the last verse. */
export const mannerFor = (verse: number, verses: number): Manner => (verse === verses - 1 ? 'plenum' : verse % 2 ? 'organum' : 'chorale')
