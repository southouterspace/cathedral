import { m, type BayDesign, type Dims } from '../model/params'
import type { Plan } from '../model/plan'

/**
 * The outer walls of the aisles may run in waves between their buttresses. The wave has one size at the foot and another
 * at the top, and a straight line joins the two at every point along the wall, so the face is a ruled surface: a mason
 * sets it out with cords stretched from a curve on the ground to a curve on the scaffold. See sources.md.
 */
export interface Wave {
  /** How far the wall swells, in metres, outwards where positive, at the ground and at the wall's head. */
  foot: number; top: number
  /** Swells in one bay. */
  count: number
  bay: number
  /** Height of the wall's head. */
  high: number
  /** Length beside each pier line where the wall stays straight, so that buttress, shafts and ribs meet it as ever. */
  rest: number
  /** Where the aisle begins to follow the wall, and the wall's inner face, from the middle of the church. */
  x0: number; x1: number
}
/** Null where the walls are straight. */
export function waveOf(d: BayDesign, g: Dims): Wave | null {
  if (!d.waveFoot && !d.waveTop) return null
  // Inwards the wall must leave room to walk, and outwards it may not pass its buttresses.
  const x0 = g.a + g.tw / 2, x1 = g.outer - g.outerWall / 2, size = (v: number) => Math.min(Math.max(0.3, g.bd - 0.4), Math.max(-0.3 * (x1 - x0), m(v)))
  return { foot: size(d.waveFoot), top: size(d.waveTop), count: Math.max(1, Math.round(d.waveCount)), bay: g.L, high: g.arcadeTop + 0.6, rest: Math.min(0.5, g.L * 0.1), x0, x1 }
}
/** Size of the wave at a height. */
export const sizeAt = (w: Wave, y: number) => w.foot + (w.top - w.foot) * Math.min(1, Math.max(0, y / w.high))
const phase = (w: Wave, z: number) => (Math.PI * 2 * w.count * Math.min(w.bay - 2 * w.rest, Math.max(0, z + w.bay / 2 - w.rest))) / (w.bay - 2 * w.rest)
/** How much of the wave is felt at a place along the bay, from 0 at its piers to 1 on a crest. `z` is measured from the middle of the bay. */
export const shareAt = (w: Wave, z: number) => (1 - Math.cos(phase(w, z))) / 2
/** How far the wall is moved outwards at a height and a place along the bay. */
export const swell = (w: Wave, y: number, z: number) => sizeAt(w, y) * shareAt(w, z)
/** How much of that reaches a point between the arcade and the wall: the vault and the roof stretch to meet it. */
const reach = (w: Wave, x: number) => { const t = Math.min(1, Math.max(0, (x - w.x0) / (w.x1 - w.x0))); return t * t * (3 - 2 * t) }
/** Where a point of the straight aisle comes to lie. */
export const bentX = (w: Wave, x: number, y: number, z: number) => x + swell(w, y, z) * reach(w, x)
/** The same, with the way a face there then looks. */
export function bend(w: Wave, x: number, y: number, z: number, n: [number, number, number]): number {
  const s = sizeAt(w, y), k = shareAt(w, z), r = reach(w, x), t = (x - w.x0) / (w.x1 - w.x0), inner = z + w.bay / 2 > w.rest && z + w.bay / 2 < w.bay - w.rest
  const fx = s * k * (t > 0 && t < 1 ? (6 * t * (1 - t)) / (w.x1 - w.x0) : 0), fy = y > 0 && y < w.high ? ((w.top - w.foot) / w.high) * k * r : 0, fz = inner ? (s * r * Math.sin(phase(w, z)) * Math.PI * w.count) / (w.bay - 2 * w.rest) : 0
  const a = n[0] / (1 + fx), b = n[1] - fy * a, c = n[2] - fz * a, l = Math.hypot(a, b, c) || 1
  n[0] = a / l; n[1] = b / l; n[2] = c / l
  return x + s * k * r
}
/** The least that the wall is moved over a patch of it, so that something flat set there is never buried in the stone. */
export function leastSwell(w: Wave, half: number, y0: number, y1: number, z = 0) {
  let least = Infinity
  for (const y of [y0, y1]) for (let i = -4; i <= 4; i++) least = Math.min(least, swell(w, y, z + (i / 4) * half))
  return least
}

/** How many bays of an arm have waved walls. Under the west towers, and where a stair stands in the corner of an arm, the wall stays straight. */
export const wavedBays = (d: BayDesign, l: Plan) => ({ nave: l.nave - 1, choir: l.choir, transept: l.transept - (d.heights ? 1 : 0) })
/** Whether the aisle bay whose middle stands here keeps a straight wall. */
export function keepsStraight(d: BayDesign, l: Plan, x: number, z: number) {
  const n = wavedBays(d, l), i = Math.round((Math.max(Math.abs(x), Math.abs(z)) - l.corner) / l.g.L - 0.5)
  return i >= (x ? n.transept : z > 0 ? n.nave : n.choir)
}
