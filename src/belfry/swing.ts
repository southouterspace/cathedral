import type { BelfryDesign, BellOwn } from './design'

/** How one bell moves and pulls. Forces are in newtons, for the bell and its yoke together. */
export interface Hang {
  /** Greatest lean to either side, in radians. */
  angle: number
  /** Seconds for a swing there and back, and between strokes. Both 0 when it hangs still. */
  period: number; stroke: number
  /** Sideways pull at 1, 3 and 5 times the swing, and the greatest at any moment. */
  pull: [number, number, number]; most: number
  /** Greatest downward load. */
  down: number
  /** Weight with the yoke. */
  weight: number
  /** From the axle down to the lip, and the furthest the lip reaches sideways. */
  drop: number; reach: number
}
export const G = 9.81
const RAD = Math.PI / 180

/** From the axle to the middle of the bell's weight, for a straight yoke. Fitted to the strokes a minute given in DIN 4178 (1978). */
export const arm = (d: number) => 0.66 * d + 0.04
/** The swing that DIN 4178 (1978) gives a bell of medium weight, in degrees: 51 for the greatest and 80 for the least. */
export const usualSwing = (d: number) => 65.7 - 17.5 * Math.log(d)
/** m s² / (Θ + m s²), from the same table. */
export const SHAPE = 0.76

/** Time for one swing there and back at a given lean, from the time for a very small one. */
export function slow(t0: number, angle: number) {
  // The arithmetic-geometric mean gives the pendulum's elliptic integral exactly.
  let a = 1, b = Math.cos(Math.min(angle, 3.1) / 2)
  for (let i = 0; i < 12; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]
  return t0 / a
}

/**
 * The sideways pull of a swinging bell, split into its beats. In units of c·G, where c is the shape number above:
 * H = 3/2 sin 2φ − 2 sin φ cos α (Eusani, Glockentürme, University of Wuppertal, after DIN 4178).
 */
export function beats(angle: number): { by: [number, number, number]; most: number; down: number } {
  const n = 1200, T = slow(2 * Math.PI, angle), dt = T / n, out: [number, number, number] = [0, 0, 0]; let p = angle, v = 0, most = 0, down = 0
  const f = (x: number) => -Math.sin(x)
  for (let i = 0; i < n; i++) {
    const H = 1.5 * Math.sin(2 * p) - 2 * Math.sin(p) * Math.cos(angle); most = Math.max(most, Math.abs(H)); down = Math.max(down, 3 * Math.cos(p) ** 2 - 2 * Math.cos(p) * Math.cos(angle) - 1)
    for (let k = 0; k < 3; k++) out[k] += (H * Math.cos((2 * k + 1) * 2 * Math.PI * (i / n)) * 2) / n
    const a1 = f(p), v2 = v + (a1 * dt) / 2, a2 = f(p + (v * dt) / 2), v3 = v + (a2 * dt) / 2, a3 = f(p + (v2 * dt) / 2), v4 = v + a3 * dt, a4 = f(p + v3 * dt)
    p += (dt / 6) * (v + 2 * v2 + 2 * v3 + v4); v += (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)
  }
  return { by: out.map(Math.abs) as [number, number, number], most, down }
}
const kept = new Map<number, ReturnType<typeof beats>>()
const beatsAt = (angle: number) => { const k = Math.round((angle / RAD) * 2); let b = kept.get(k); if (!b) kept.set(k, (b = beats((k / 2) * RAD))); return b }

/** Hangs a bell. `greatest` is the mouth of the greatest bell, whose lean the design sets. */
export function hang(d: Pick<BelfryDesign, 'hanging' | 'swing'>, diameter: number, mass: number, greatest: number, /** Height of the bell from lip to crown, m. */ body = diameter * 0.78, own: Pick<BellOwn, 'hanging' | 'swing'> = {}): Hang {
  const how = own.hanging ?? d.hanging, taller = body - diameter * 0.78, s = arm(diameter) + taller * 0.5, turn = mass * s * s * (1 / SHAPE - 1), still = how === 'still'
  // Distances in a balanced yoke: the axle sits lower, and a block of 28% of the bell's weight stands over it. My own estimate, set to pull about as little as the Spanish bells Ivorra measured.
  const balanced = how === 'balanced', a = balanced ? s * 0.3 : s, block = balanced ? mass * 0.28 : mass * 0.08, up = balanced ? diameter * 0.45 : 0
  const S = mass * a - block * up, I = turn + mass * a * a + block * up * up, weight = (mass + block) * G
  const lean = how === 'full' ? 178 : own.swing ?? Math.min(150, usualSwing(diameter) * (d.swing / usualSwing(greatest))), angle = still ? 0 : lean * RAD
  const drop = a + diameter * 0.36 + taller * 0.5, reach = Math.hypot(drop, diameter / 2), tilt = Math.atan2(diameter / 2, drop)
  const out = { angle, weight, drop, reach: still ? diameter / 2 : reach * Math.sin(Math.min(Math.PI / 2, angle + tilt)) }
  if (still) return { ...out, period: 0, stroke: 0, pull: [0, 0, 0], most: 0, down: weight }
  const b = beatsAt(angle), force = (S * S * G) / I, period = slow(2 * Math.PI * Math.sqrt(I / (G * S)), angle)
  return { ...out, period, stroke: period / 2, pull: b.by.map(x => x * force) as [number, number, number], most: b.most * force, down: weight + b.down * force }
}
