import type { BelfryDesign, Tower } from './design'
import { hang, type Hang } from './swing'
import { layout } from './layout'

/** A bell as cast: its mouth in metres, its weight in kg, and its strike note, which is half its nominal. */
export interface Cast { diameter: number; mass: number; hz: number; note: string }
/** A bell where it hangs. `period` is the time between strokes, 0 when it hangs still; x, y, z is the middle of its axle. */
export interface Bell extends Cast { period: number; x: number; y: number; z: number; tower: 'north' | 'south'; /** Which way it swings. */ way: 'x' | 'z' }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/**
 * Pitch times width, and weight over width cubed. Light and medium follow the table of bells in DIN 4178 (1978); heavy
 * follows the nine bells cast for Notre-Dame de Paris in 2012, whose small ones are thicker for their size.
 */
export const RIBS = {
  light: { tone: () => 386, weight: () => 500 },
  medium: { tone: () => 408, weight: () => 535 },
  heavy: { tone: (d: number) => 430 + 88 * clamp(1.4 - d, 0, 0.8), weight: (d: number) => 685 + 210 * clamp(1.5 - d, 0, 0.8) },
}
export type Rib = keyof typeof RIBS

export const hzOf = (d: number, rib: Rib = 'heavy') => RIBS[rib].tone(d) / d
export const massOf = (d: number, rib: Rib = 'heavy') => RIBS[rib].weight(d) * d ** 3
/** The width that sounds a given note. */
export function widthOf(hz: number, rib: Rib = 'heavy') { let d = 430 / hz; for (let i = 0; i < 40; i++) d = RIBS[rib].tone(d) / hz; return d }
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** The nearest note, at A = 440 Hz. */
export function noteOf(hz: number) { const n = Math.round(69 + 12 * Math.log2(hz / 440)); return `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}` }
export const castOf = (diameter: number, rib: Rib = 'heavy'): Cast => { const hz = hzOf(diameter, rib); return { diameter, mass: massOf(diameter, rib), hz, note: noteOf(hz) } }

/** Steps above the greatest bell, in semitones, repeated at the octave. */
export const TUNINGS = { chant: [0, 3, 5, 7, 10], scale: [0, 2, 4, 5, 7, 9, 11], chord: [0, 4, 7, 9] }

/** The bells before they are hung, greatest first. */
export function castRing(d: BelfryDesign): Cast[] {
  const n = Math.round(d.count)
  if (d.tuning === 'own') return Array.from({ length: n }, (_, i) => castOf(d.own[i] ?? (d.own.length ? d.own[d.own.length - 1] * 0.9 ** (i - d.own.length + 1) : d.largest * 0.9 ** i), d.rib)).sort((a, b) => b.diameter - a.diameter)
  const steps = TUNINGS[d.tuning], low = hzOf(d.largest, d.rib)
  return Array.from({ length: n }, (_, i) => castOf(i ? widthOf(low * 2 ** (Math.floor(i / steps.length) + steps[i % steps.length] / 12), d.rib) : d.largest, d.rib))
}

/** Every bell in its place, greatest first, for the metal, the forces and the sound alike. */
export function ringOf(d: BelfryDesign, towers: Tower[]): Bell[] {
  return layout(d, towers).flatMap(f => f.seats.map(s => ({ ...s.bell, period: s.hang.stroke, x: s.x, y: s.y, z: s.z, tower: f.tower.id, way: s.way }))).sort((a, b) => b.diameter - a.diameter)
}
export type { Hang }
export { hang }
