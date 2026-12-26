/** Two channels of sound. */
export interface Stereo { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }
/** One phrase of music. The sound runs past `length`, where the next phrase begins, so that nothing is cut off. */
export interface Phrase extends Stereo { length: number }

export const stereo = (seconds: number, rate: number): Stereo => { const n = Math.ceil(seconds * rate); return { left: new Float32Array(n), right: new Float32Array(n) } }
export const db = (v: number) => 10 ** (v / 20)
export const cents = (v: number) => 2 ** (v / 1200)

/** Repeatable chance, so that the same phrase always sounds the same. */
export function chance(seed: number) {
  let a = (seed * 2654435761) >>> 0
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return { next, spread: () => next() * 2 - 1, bell: () => next() + next() + next() - 1.5 }
}
export type Chance = ReturnType<typeof chance>

/** A value that wanders smoothly between -1 and 1, about `perSecond` times a second. */
export function wander(c: Chance, perSecond: number) {
  const knots = Array.from({ length: 64 }, () => c.spread())
  return (t: number) => { const p = Math.max(0, t) * perSecond, i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f); return knots[i % 64] * (1 - s) + knots[(i + 1) % 64] * s }
}

/** Equal-power placing, from -1 at the left to 1 at the right. */
export const pan = (p: number): [number, number] => { const a = ((Math.max(-1, Math.min(1, p)) + 1) * Math.PI) / 4; return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2] }

export function rms(x: Float32Array, from = 0, to = x.length) { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)) }
