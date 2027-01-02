import { airIn } from '../dome/dome'
import type { Plan } from '../model/plan'
import type { Space } from './echo'

/** The air within a church, for its echo and its daylight: of the whole, or of a run of bays `long` metres from end to end. */
export function airOf(l: Plan, long?: number): Space {
  const g = l.g, whole = long === undefined, length = long ?? l.west + l.east, run = length + (whole ? 2 * (l.south - l.corner) : 0)
  const high = 2 * g.va, low = 2 * (g.outer - g.a), round = whole ? (Math.PI / 2) * l.ring ** 2 : 0
  const volume = run * (high * g.H * 0.92 + low * g.arcadeTop * 0.9) + round * g.arcadeTop + (Math.PI / 2) * g.a ** 2 * g.H * 0.8 + (whole && l.dome ? airIn(l.dome) : 0)
  // Walls and floor, and as much again for shafts, mouldings and piers.
  const surface = (run * (2 * g.H + 2 * g.arcadeTop + 2 * (high + low)) + round * 3 + (whole && l.dome ? 2 * Math.PI * l.dome.R * (l.dome.spring - l.dome.ring + l.dome.rise) : 0)) * 1.6
  return { volume, surface, length, height: g.H }
}
