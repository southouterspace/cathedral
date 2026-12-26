import { chance, rms, stereo, type Stereo } from './dsp'

/** The building as sound meets it: cubic metres of air, square metres of surface, and metres long and high inside. */
export interface Space { volume: number; surface: number; length: number; height: number }

export const OCTAVES = [125, 250, 500, 1000, 2000, 4000, 8000]
/**
 * What share of the sound each octave loses at a surface, taken over stone, glass, openings and furniture together. It
 * is set so that a space the size of Notre-Dame gives the times published for it: 8.5, 8.0, 7.5, 6.0, 4.5 and 2.7 s
 * from 125 to 4000 Hz (Hamayon, quoted in Katz and Weber 2020, doi.org/10.3390/acoustics2040044).
 */
const LOSS = [0.0565, 0.0595, 0.0625, 0.0725, 0.0755, 0.082, 0.09]
/** What the air itself takes, per metre, at 50% humidity and 20 degrees. This is why a great church is dark. */
const AIR = [0.0001, 0.0003, 0.0006, 0.0010, 0.0023, 0.0061, 0.0215]

/** Seconds for each octave to fall by 60 decibels, by Sabine's rule. */
export const echoTimes = (s: Space) => OCTAVES.map((_, i) => Math.min(11, Math.max(0.4, (0.161 * s.volume) / (s.surface * LOSS[i] + 4 * AIR[i] * s.volume))))

/** Where one voice's direct sound and the echo are equally loud, in metres. */
export const reach = (s: Space) => 0.057 * Math.sqrt(s.volume / echoTimes(s)[2]) * 1.4

/** Fourier's transform in place, for a length that is a power of two. `way` is 1 to take a sound apart and -1 to put it back. */
function fourier(re: Float64Array, im: Float64Array, way: 1 | -1) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b } }
  const cs = new Float64Array(n / 2), sn = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos((2 * Math.PI * i) / n); sn[i] = -way * Math.sin((2 * Math.PI * i) / n) }
  for (let len = 2; len <= n; len <<= 1) for (let half = len >> 1, step = n / len, from = 0; from < n; from += len) {
    for (let k = 0; k < half; k++) { const c = cs[k * step], s = sn[k * step], i = from + k, j = i + half, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b }
  }
}
/**
 * Splits both ears into their octaves, which add back to the whole. The edges are steep: an octave that takes nine seconds to
 * die must leave nothing in one that takes a single second, or the echo would hiss.
 */
function split(x: Stereo, rate: number): Stereo[] {
  const size = x.left.length, n = 2 ** Math.ceil(Math.log2(size + rate * 0.1)), re = new Float64Array(n), im = new Float64Array(n)
  // One transform carries both ears, as the two halves of a complex number.
  re.set(x.left); im.set(x.right); fourier(re, im, 1)
  /** How much of a pitch lies above an edge: none to all within a third of an octave. */
  const above = (f: number, edge: number) => { const u = Math.min(1, Math.max(0, Math.log2(f / edge) * 3 + 0.5)); return u * u * (3 - 2 * u) }
  return OCTAVES.map((c, b) => {
    const r = new Float64Array(n), i = new Float64Array(n)
    for (let k = 0; k <= n / 2; k++) {
      const f = Math.max(1e-3, (k * rate) / n), g = (b ? above(f, c / Math.SQRT2) : 1) * (b < OCTAVES.length - 1 ? 1 - above(f, c * Math.SQRT2) : 1) / n
      if (!g) continue
      const m = (n - k) % n; r[k] = re[k] * g; i[k] = im[k] * g; if (m !== k) { r[m] = re[m] * g; i[m] = im[m] * g }
    }
    fourier(r, i, -1); return { left: Float32Array.from(r.subarray(0, size)), right: Float32Array.from(i.subarray(0, size)) }
  })
}

/** York Minster's own echo, octave by octave: seconds to fall by 60 decibels, and how long the recording stays clear of its own hiss. */
const MINSTER = { secs: [7.9, 8, 8, 7.4, 5.7, 3.7, 1.4], clear: [4.4, 4.6, 5, 5, 4.4, 2.6, 0.9] }

/**
 * The echo of a clap in the building. It is the echo recorded in the nave of York Minster, with each octave made to die
 * away as fast as this building's size asks. Where the recording sinks into hiss, a smooth wash carries on at the same rate.
 */
export function minster(real: Stereo, s: Space, rate: number, seed = 1): Stereo {
  const T = echoTimes(s), secs = Math.min(10, Math.max(...T) * 1.02), out = stereo(secs, rate), n = out.left.length, c = chance(seed * 977)
  const heard = stereo(secs, rate), hiss = stereo(secs, rate); heard.left.set(real.left.subarray(0, n)); heard.right.set(real.right.subarray(0, n))
  for (const ear of [hiss.left, hiss.right]) for (let i = 0; i < n; i++) ear[i] = c.spread()
  const wash = split(hiss, rate)
  split(heard, rate).forEach((both, b) => {
    const k = Math.exp((-6.91 / rate) * (1 / T[b] - 1 / MINSTER.secs[b])), fall = Math.exp(-6.91 / (rate * T[b])), end = Math.floor(MINSTER.clear[b] * rate), join = Math.floor(0.4 * rate)
    for (const side of ['left', 'right'] as const) {
      const ear = out[side], band = both[side], tail = wash[b][side]; let g = 1
      for (let i = 0; i < Math.min(n, end); i++) { band[i] *= g; g *= k }
      if (end < n) {
        // Over the join both are at the level they should have in its middle, so the fall runs straight through.
        let w = (rms(band, end - join, end) / rms(tail, end - join, end)) * fall ** (-join / 2)
        for (let i = end - join; i < n; i++) { const u = Math.min(1, (i - end + join) / join); band[i] = (u < 1 ? band[i] * Math.cos((u * Math.PI) / 2) : 0) + tail[i] * w * Math.sin((u * Math.PI) / 2); w *= fall }
      }
      for (let i = 0; i < n; i++) ear[i] += band[i]
    }
  })
  return level(out, rate)
}

/**
 * An echo worked out from numbers alone, for when the recording cannot be had. The first returns come off the walls, floor and vault at the times its size sets.
 * They crowd together into a smooth wash whose high notes die first. Each ear hears its own version.
 */
export function echo(s: Space, rate: number, seed = 1): Stereo {
  const T = echoTimes(s), secs = Math.min(10, Math.max(...T) * 1.02), out = stereo(secs, rate), n = out.left.length
  const width = Math.min(s.length, Math.max(4, s.volume / (s.length * s.height))), c = chance(seed * 211), speed = 343
  // The mean distance between two walls sets how soon the returns run together.
  const free = (4 * s.volume) / s.surface / speed, mix = Math.min(0.3, free * 4)
  const early: { at: number; g: number; p: number }[] = []
  for (let x = -3; x <= 3; x++) for (let y = 0; y <= 2; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue
    const dx = x * width + (x % 2 ? width * 0.12 : 0), dy = y * s.height * 0.92, dz = z * s.length * 0.62 + 9, d = Math.hypot(dx, dy, dz)
    if (d < 340) early.push({ at: (d - 9) / speed, g: (0.86 ** (Math.abs(x) + y + Math.abs(z)) * 9) / d, p: Math.max(-1, Math.min(1, dx / d)) })
  }
  const clap = stereo(secs, rate)
  ;[clap.left, clap.right].forEach((raw, e) => {
    const side = e ? 1 : -1
    for (let i = 0; i < n; i++) { const t = i / rate, up = Math.min(1, t / mix); raw[i] = c.spread() * up * up * 0.045 }
    for (const r of early) {
      // Carved stone scatters every return into a short cluster.
      for (let k = 0; k < 9; k++) { const i = Math.floor((r.at + 0.0004 * side * r.p + (k ? c.next() * 0.009 : 0)) * rate); if (i >= 0 && i < n) raw[i] += (r.g * (1 + 0.5 * side * r.p) * (k ? 0.4 * c.spread() : 0.55)) }
    }
  })
  split(clap, rate).forEach((band, b) => { const k = Math.exp(-6.91 / (T[b] * rate)); let g = 1; for (let i = 0; i < n; i++) { out.left[i] += band.left[i] * g; out.right[i] += band.right[i] * g; g *= k } })
  return level(out, rate)
}

/** Ends an echo softly, and brings both ears to the same total, so that a change of building changes the echo and not the loudness. */
function level(out: Stereo, rate: number) {
  const n = out.left.length, fade = Math.min(n, Math.floor(rate * 0.4))
  for (const ear of [out.left, out.right]) { for (let i = 0; i < fade; i++) ear[n - 1 - i] *= i / fade; let p = 0; for (const v of ear) p += v * v; const g = 1 / Math.sqrt(p); for (let i = 0; i < n; i++) ear[i] *= g }
  return out
}
