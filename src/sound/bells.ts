import { chance, stereo, type Stereo } from './dsp'

/**
 * How a church bell rings. The five named partials are close to those measured on a tuned bell by Perrin, Charnley and
 * dePont (1983), pulled a little out of true as medieval founders left them. Those above follow the old ninth bell of St Mary
 * le Tower, Ipswich, against its nominal. Strengths and dying times are my own estimates for a bell of this weight.
 */
const PARTIALS: { name: string; ratio: number; level: number; secs: number; beat: number }[] = [
  { name: 'hum', ratio: 0.506, level: 0.42, secs: 38, beat: 0.09 }, { name: 'prime', ratio: 0.993, level: 0.5, secs: 17, beat: 0.21 }, { name: 'tierce', ratio: 1.187, level: 0.62, secs: 19, beat: 0.27 },
  { name: 'quint', ratio: 1.506, level: 0.2, secs: 9, beat: 0.32 }, { name: 'nominal', ratio: 2, level: 0.8, secs: 9.5, beat: 0.6 }, { name: 'tenth', ratio: 2.52, level: 0.16, secs: 5, beat: 0.5 },
  { name: 'superquint', ratio: 3.02, level: 0.7, secs: 5.6, beat: 0.8 }, { name: 'octave nominal', ratio: 4.16, level: 0.55, secs: 3.6, beat: 1.1 }, { name: 'I-7', ratio: 5.42, level: 0.42, secs: 2.4, beat: 1.4 },
  { name: 'I-8', ratio: 6.76, level: 0.32, secs: 1.6, beat: 1.8 }, { name: 'I-9', ratio: 8.16, level: 0.25, secs: 1.1, beat: 2 }, { name: 'I-10', ratio: 9.58, level: 0.19, secs: 0.8, beat: 2.3 }, { name: 'I-11', ratio: 11.06, level: 0.15, secs: 0.6, beat: 2.6 },
  { name: 'I-12', ratio: 12.54, level: 0.11, secs: 0.45, beat: 2.8 }, { name: 'I-13', ratio: 14.04, level: 0.08, secs: 0.35, beat: 3 },
]

/** Four bells tuned D, F, G and A, the first notes of the Te Deum chant. `swing` is the time between strokes. */
export const BELLS = [
  { id: 'great', hz: 146.8, swing: 2.13, level: 1 }, { id: 'second', hz: 174, swing: 1.87, level: 0.8 }, { id: 'third', hz: 195.8, swing: 1.71, level: 0.7 }, { id: 'small', hz: 220.2, swing: 1.57, level: 0.6 },
]
export const RING = 26

/** One stroke of the clapper, left to die away. */
export function bell(hz: number, rate: number, seed = 1, seconds = RING): Stereo {
  const out = stereo(seconds, rate), n = out.left.length, c = chance(seed * 389), size = (146.8 / hz) ** 0.8
  for (const p of PARTIALS) {
    const f = hz * p.ratio * (1 + c.spread() * 0.003), tau = (p.secs * size) / 6.91
    // No bell is perfectly round, so each partial is a pair that beats slowly.
    for (const side of [-1, 1]) {
      const th = (2 * Math.PI * (f + (side * p.beat * (0.7 + c.next() * 0.6)) / 2)) / rate, cs = Math.cos(th), sn = Math.sin(th), k = Math.exp(-1 / (tau * rate)), g = p.level * (side < 0 ? 0.62 : 0.38)
      const width = c.spread() * 0.22, gl = 1 - width, gr = 1 + width, rise = 1 - Math.exp(-1 / (rate * (0.0006 + 0.25 / f)))
      let re = 0, im = 0, env = 1, soft = 0; re = Math.cos(c.next() * 6.28); im = Math.sqrt(1 - re * re)
      for (let i = 0; i < n; i++) { env *= k; if (env < 1e-6) break; soft += (1 - soft) * rise; const r = re * cs - im * sn; im = re * sn + im * cs; re = r; const y = im * env * soft * g; out.left[i] += y * gl; out.right[i] += y * gr }
    }
  }
  // Iron meeting bronze: a very short, bright knock.
  let low = 0; for (let i = 0; i < rate * 0.05; i++) { low += (c.spread() - low) * 0.45; const y = low * Math.exp(-i / (rate * 0.006)) * Math.min(1, i / (rate * 0.0008)) * 0.9; out.left[i] += y; out.right[i] += y }
  const fade = Math.floor(rate * 2); for (let i = 0; i < fade; i++) { const g = i / fade; out.left[n - 1 - i] *= g; out.right[n - 1 - i] *= g }
  let peak = 0; for (const x of [out.left, out.right]) for (const v of x) peak = Math.max(peak, Math.abs(v))
  for (const x of [out.left, out.right]) for (let i = 0; i < n; i++) x[i] *= 0.5 / peak
  return out
}
