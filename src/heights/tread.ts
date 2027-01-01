import type { Ground, Shape } from '../build/pack'
import { floorAt, step } from '../view/ground'
import { pace, turned, type Foot } from './walk'

export interface Tread extends Foot { /** How far a winding stair has turned the walker's eyes. */ turn: number; dark: boolean }
/** One substep. A walker is at home on the floor and on every way above it, and passes from one to the other wherever they meet. */
function one(s: Shape, floor: Ground, foot: Foot, dx: number, dz: number): Tread {
  const u = s.upper!, x = foot.x + dx, z = foot.z + dz, way = pace(u.ways, foot, dx, dz), ground = floorAt(s, foot.x, foot.z)
  /** The well of a stair starts at the floor, but there is no floor to walk on inside it, nor over a flight that goes down. */
  const well = (x: number, z: number) => u.ways.some(w => w.k === 'vice' && Math.hypot(x - w.v.x, z - w.v.z) < w.v.r + 0.1) || u.holes.some(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)
  const low = Math.abs(foot.y - ground) < 0.3 && !well(foot.x, foot.z) ? step(floor, foot, dx, dz, 0.3, !pace(u.ways, foot, 0, 0), s.site) : null
  const off = low && !well(low.x, low.z) ? Math.hypot(low.x - x, low.z - z) : Infinity
  if (way && way.off <= off + 0.004) {
    const turn = way.way.k === 'vice' ? -way.way.v.sense * (turned(way.way.v, way.x, way.y, way.z) - turned(way.way.v, foot.x, foot.y, foot.z)) : 0
    return { x: way.x, y: way.y, z: way.z, turn, dark: way.way.dark }
  }
  if (low && off < Infinity) return { x: low.x, y: floorAt(s, low.x, low.z), z: low.z, turn: 0, dark: false }
  return { ...foot, turn: 0, dark: pace(u.ways, foot, 0, 0)?.way.dark ?? false }
}
/** Walks from `foot`, up or down as the ways lead. */
export function tread(s: Shape, floor: Ground, foot: Foot, dx: number, dz: number): Tread {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05)); let at: Tread = { ...foot, turn: 0, dark: false }, turn = 0
  for (let i = 0; i < n; i++) { at = one(s, floor, at, dx / n, dz / n); turn += at.turn }
  return { ...at, turn }
}
