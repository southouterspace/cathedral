import type { Shape } from '../build/pack'
import type { Vec3 } from '../build/mesh'
import { symbolsOf } from '../model/symbols'
import type { Reading } from '../view/procession'
import type { Climb, StopId } from './walk'

export const STOP_NAMES: Record<StopId, string> = { door: 'The stair door', triforium: 'The triforium', ledge: 'Below the high windows', gutter: 'The edge of the roof', roof: 'Above the vaults', wheel: 'The great wheel', bells: 'The bell chamber', top: 'The foot of the spire' }

/** What is told at each stop. sources.md lists where each fact was read. */
export function heightsReading(id: StopId, steps: number): Reading {
  const over = 'The ways up', stair = symbolsOf('stair')[0]
  if (id === 'door') return { over, title: stair.title, text: stair.text, quote: stair.quote, source: stair.source, then: { title: 'Amiens', text: 'Amiens has six spiral stairs hidden in its outer buttresses. One of them is entered from a chapel in the south arm.', source: 'Columbia University, Life of a Cathedral: Notre-Dame of Amiens' } }
  if (id === 'triforium') return { over, title: 'A street inside the wall', text: 'Behind the small arches a passage runs the length of the church. At Amiens the stair comes out here about half way up, over the nave and under the great windows.', source: 'Columbia University, Life of a Cathedral: Notre-Dame of Amiens' }
  if (id === 'ledge') return { over, title: 'Along the sills of the windows', text: 'A walk goes round the outside at the foot of the high windows, and passes behind the heads of the flying buttresses. Glaziers and masons could reach their work from it. Villard de Honnecourt drew one at Reims.', quote: 'one can walk past along the sills of the windows', source: 'Villard de Honnecourt on Reims, 13th century, translated in Paul Frankl, The Gothic, p. 47' }
  if (id === 'gutter') return { over, title: 'Behind the battlements', text: 'At the head of the wall a gutter of lead lies between the great roof and a parapet. It carries off the rain, and it is wide enough to walk. Villard says that Reims should have battlements here, so that one can go round the roof.', source: 'Villard de Honnecourt on Reims, 13th century, translated in Paul Frankl, The Gothic, p. 47' }
  if (id === 'roof') return { over, title: 'Between the vault and the roof', text: 'What was a ceiling from below is a row of stone hills from above. The vaults are no floor to walk on, so boards are laid over them. At Salisbury such a walk still runs between the vaults and the roof.', source: 'Salisbury Cathedral, tower tour; University of Virginia, photographs of Salisbury Cathedral' }
  if (id === 'wheel') return { over, title: 'A crane worked by walking', text: 'Someone walking inside the wheel wound up stone, lead and timber through an opening in the vault. Salisbury keeps a wheel of the 14th century in its tower. England’s old building cranes survive only in church towers, above the vault and below the roof.', source: 'Historic England Archive BB71/02462; Andrea Matthies, Medieval Treadwheels, 1992' }
  if (id === 'bells') return { over, title: 'The room of the bells', text: 'The openings are wide and slatted, so that the sound goes out and the rain does not come in. In Paris too the way to the bells leads up a tower stair and past doors onto the roof timbers.', source: 'City of Paris, on the towers of Notre-Dame' }
  return { over, title: 'The foot of the spire', text: `You stand ${steps} steps above the floor. At Salisbury 332 steps lead to the foot of the spire, 68 m up, by narrow spirals and through the roof.`, source: 'Salisbury Cathedral, tower tour' }
}

const H = Math.PI / 2, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (t: number) => t * t * (3 - 2 * t)
export interface HighPose { x: number; y: number; z: number; yaw: number; pitch: number; stop: number; done: boolean }
interface Leg { t0: number; turn: number; walk: number; face: number; hold: number; from: number; to: number; stop: number }
export interface Ascent { climb: Climb; /** Evenly spaced along the way: place, and the way the walker looks there. */ way: { p: Vec3; yaw: number; pitch: number }[]; legs: Leg[]; reads: Reading[]; long: number }

/** Paces between two moments of the way. */
const EACH = 0.12
/** Makes a walk of the climb: how fast each stretch goes, where the eye turns, and how long each stop lasts. */
export function ascentOf(s: Shape): Ascent | null {
  const climb = s.upper?.climb; if (!climb?.stops.length) return null
  const way: Ascent['way'] = [], mark: number[] = [], P = climb.points
  P.forEach((p, i) => {
    mark.push(way.length); const q = P[i + 1]; if (!q) return void way.push({ p, yaw: 0, pitch: 0 })
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / EACH))
    for (let j = 0; j < n; j++) way.push({ p: p.map((v, k) => v + ((q[k] - v) * j) / n) as Vec3, yaw: 0, pitch: 0 })
  })
  const at = climb.stops.map(q => mark[q.at]), legs: Leg[] = []; let t = 0, from = 0
  climb.stops.forEach((stop, k) => {
    // Look a little ahead along this leg, never past its end, and let the eye follow smoothly.
    const to = at[k], raw = (i: number) => { const a = way[i].p, b = way[Math.min(to, i + 6)].p, flat = Math.hypot(b[0] - a[0], b[2] - a[2]); return flat < 0.05 ? null : { yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])), /* On a stair the eye rests on the steps, further down when going down. */ pitch: Math.abs(b[1] - a[1]) > flat * 0.25 ? (b[1] > a[1] ? -0.3 : -0.55) : 0 } }
    let yaw = k ? way[from].yaw : -H, last: { yaw: number; pitch: number } | null = null; const seen: { yaw: number; pitch: number }[] = []
    for (let i = from; i <= to; i++) { const r: { yaw: number; pitch: number } = raw(i) ?? last ?? { yaw, pitch: 0 }; yaw = seen.length ? yaw + wrap(r.yaw - yaw) : r.yaw; last = { yaw, pitch: r.pitch }; seen.push(last) }
    const soft = seen.map((_, i) => { let a = 0, b = 0, n = 0; for (let j = Math.max(0, i - 5); j <= Math.min(seen.length - 1, i + 5); j++) { a += seen[j].yaw; b += seen[j].pitch; n++ } return { yaw: a / n, pitch: b / n } })
    soft.forEach((v, i) => { way[from + i] = { ...way[from + i], ...v } })
    // On a winding stair the turning sets the pace, not the feet.
    let walk = 0; for (let i = from; i < to; i++) walk += Math.max(EACH / 1.5, Math.abs(way[i + 1].yaw - way[i].yaw) / 1.35)
    const before = k ? climb.stops[k - 1] : null, turn = before ? Math.max(0.6, Math.abs(wrap(way[from].yaw - before.yaw)) / 1.2) : 0, face = Math.max(0.6, Math.abs(wrap(stop.yaw - way[to].yaw)) / 1.2)
    const r = heightsReading(stop.id, s.upper!.steps), hold = 3 + `${r.text} ${r.quote ?? ''} ${r.then?.text ?? ''}`.split(' ').length / 2.9
    legs.push({ t0: t, turn, walk, face, hold, from, to, stop: k }); t += turn + walk + face + hold; from = to
    // The next leg starts from the same spot and must have its own way of looking there.
    way.splice(to, 0, { ...way[to] }); from = to + 1; for (let j = k + 1; j < at.length; j++) at[j]++
  })
  return { climb, way, legs, reads: climb.stops.map(q => heightsReading(q.id, s.upper!.steps)), long: t }
}

/** When the walker comes to stand at a stop. */
export const arrives = (a: Ascent, stop: number) => { const l = a.legs[stop]; return l.t0 + l.turn + l.walk + l.face }

/** Where the walker is, t seconds after setting out. */
export function ascend(a: Ascent, t: number): HighPose {
  const l = [...a.legs].reverse().find(l => t >= l.t0) ?? a.legs[0], stop = a.climb.stops[l.stop], before = a.climb.stops[l.stop - 1]
  const pose = (p: Vec3, yaw: number, pitch: number, k: number): HighPose => ({ x: p[0], y: p[1], z: p[2], yaw, pitch, stop: k, done: t >= a.long })
  const turned = (p: Vec3, y0: number, p0: number, y1: number, p1: number, u: number, k: number) => { const e = ease(Math.min(1, Math.max(0, u))); return pose(p, y0 + wrap(y1 - y0) * e, p0 + (p1 - p0) * e, k) }
  let u = t - l.t0
  if (u < l.turn && before) { const w = a.way[l.from]; return turned(w.p, before.yaw, before.pitch, w.yaw, w.pitch, u / l.turn, l.stop - 1) }
  u -= l.turn
  if (u < l.walk) {
    // Find the pace that this moment falls in: slow where the stair turns, quicker on the level.
    let i = l.from, left = u
    for (; i < l.to; i++) { const each = Math.max(EACH / 1.5, Math.abs(a.way[i + 1].yaw - a.way[i].yaw) / 1.35); if (left < each) { const f = left / each, p = a.way[i], q = a.way[i + 1]; return pose(p.p.map((v, k) => v + (q.p[k] - v) * f) as Vec3, p.yaw + (q.yaw - p.yaw) * f, p.pitch + (q.pitch - p.pitch) * f, Math.max(-1, l.stop - 1)) } left -= each }
  }
  u -= l.walk; const w = a.way[l.to]
  return turned(w.p, w.yaw, w.pitch, stop.yaw, stop.pitch, u / l.face, l.stop)
}
