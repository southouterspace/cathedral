import { chance, stereo, type Stereo } from './dsp'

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

/** Splits a sound into the octaves in place: each entry is what lies between two edges, and they add back to the whole. */
function split(x: Float32Array, rate: number): Float32Array[] {
  const out: Float32Array[] = []; let rest = x
  for (const c of OCTAVES.slice(0, -1)) {
    const k = 1 - Math.exp((-2 * Math.PI * c * Math.SQRT2) / rate), low = new Float32Array(x.length), high = new Float32Array(x.length); let a = 0, b = 0
    for (let i = 0; i < x.length; i++) { a += (rest[i] - a) * k; b += (a - b) * k; low[i] = b; high[i] = rest[i] - b }
    out.push(low); rest = high
  }
  out.push(rest); return out
}

/**
 * The echo of a clap in the building. The first returns come off the walls, floor and vault at the times its size sets.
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
  ;[out.left, out.right].forEach((ear, e) => {
    const raw = new Float32Array(n), side = e ? 1 : -1
    for (let i = 0; i < n; i++) { const t = i / rate, up = Math.min(1, t / mix); raw[i] = c.spread() * up * up * 0.045 }
    for (const r of early) {
      // Carved stone scatters every return into a short cluster.
      for (let k = 0; k < 9; k++) { const i = Math.floor((r.at + 0.0004 * side * r.p + (k ? c.next() * 0.009 : 0)) * rate); if (i >= 0 && i < n) raw[i] += (r.g * (1 + 0.5 * side * r.p) * (k ? 0.4 * c.spread() : 0.55)) }
    }
    split(raw, rate).forEach((band, b) => { const k = Math.exp(-6.91 / (T[b] * rate)); let g = 1; for (let i = 0; i < n; i++) { ear[i] += band[i] * g; g *= k } })
    const fade = Math.floor(rate * 0.4); for (let i = 0; i < fade; i++) ear[n - 1 - i] *= i / fade
  })
  // Both ears are brought to the same total, so that a change of building changes the echo and not the loudness.
  for (const ear of [out.left, out.right]) { let p = 0; for (const v of ear) p += v * v; const g = 1 / Math.sqrt(p); for (let i = 0; i < n; i++) ear[i] *= g }
  return out
}
