import { echoTimes, type Space } from '../sound/echo'
import { pipesOf, type Division, type OrganDesign } from './design'
import { KINDS, type Kind, type Stop, type Tone } from './stops'
import { rankHz, spoken } from './pipes'
import BANDS from './recorded/bands.json'
import { AT_C } from './stops'

/** Octaves that are reckoned, by their middles in hertz, and what the ear makes of each at moderate loudness (the A curve). */
export const BAND = [63, 125, 250, 500, 1000, 2000, 4000, 8000], EAR = [-26.2, -16.1, -8.6, -3.2, 0, 1.2, 1, -1.1]
/** Measured from the recordings that are played: for each pipe its pitch, then its level in each octave, in decibels. */
const MADE = BANDS as unknown as Record<Tone, number[][]>

/** What each octave gains on its way to a seat, as power: straight from the organ, and by way of the walls. */
export function road(s: Space, far: number) {
  const t = echoTimes(s), T = [t[0], ...t]
  return BAND.map((_, i) => 1 / (4 * Math.PI * far ** 2) + (4 * T[i]) / (0.161 * s.volume))
}
/** Power of the pipes of a stop on one key, in each octave, as they are played here. */
export function powers(o: OrganDesign, d: Division, s: Stop, key: number): number[] {
  const out = BAND.map(() => 0), rows = MADE[(KINDS[s.kind] as Kind).tone]
  for (const r of pipesOf(d, s, key)) {
    const hz = rankHz(o, key, r.feet), { db, bright } = spoken(o, d, s, key, r), row = rows.reduce((b, q) => (Math.abs(Math.log(q[0] / hz)) < Math.abs(Math.log(b[0] / hz)) ? q : b), rows[0]), two = (KINDS[s.kind] as Kind).beat ? 2 : r.count > 1 ? 2 : 1
    BAND.forEach((c, i) => { out[i] += two * 10 ** ((row[i + 1] + db) / 10) * (c > hz * 1.6 ? bright ** 2 : 1) })
  }
  return out
}
/** Level at a seat in decibels, as the ear weighs it, or NaN where nothing sounds. Nought is a plain 8′ principal at middle C heard from there. */
export function heard(power: number[], way: number[], weighed = true) { const e = power.reduce((t, p, i) => t + p * way[i] * (weighed ? 10 ** (EAR[i] / 10) : 1), 0); return e > 0 ? 10 * Math.log10(e) : NaN }
export function zero(way: number[], weighed = true) { const r = MADE.principal.reduce((b, q) => (Math.abs(q[0] - 261.6) < Math.abs(b[0] - 261.6) ? q : b)); return heard(r.slice(1).map(v => 10 ** (v / 10)), way, weighed) }

/** Opens or closes the toes from C to C until a stop grows by `slope` decibels an octave and no more, keeping its middle where it is. */
export function even(o: OrganDesign, d: Division, s: Stop, way: number[], slope = 0): number[] {
  let c = [...(s.curve?.loud ?? AT_C.map(() => 0))]; const held = AT_C.map(k => Math.min(Math.min(d.to, s.to ?? 127), Math.max(Math.max(d.from, s.from ?? 0), k)))
  for (let turn = 0; turn < 3; turn++) {
    const now = held.map(k => heard(powers(o, d, { ...s, curve: { ...s.curve, loud: c } }, k), way)), mid = now[2]; if (!Number.isFinite(mid)) return c
    c = c.map((v, i) => (Number.isFinite(now[i]) ? Math.max(-9, Math.min(9, v + mid + slope * ((held[i] - 60) / 12) - now[i])) : v))
  }
  return c.map(v => Math.round(v * 10) / 10)
}
