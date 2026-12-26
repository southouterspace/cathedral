import type { Shape } from '../build/pack'
import type { SymbolPart } from '../model/symbols'

/** A place to pause on the way in: where to stand, where to look, and which reading belongs there. */
export interface Station { x: number; z: number; yaw: number; pitch: number; hold: number; pace?: number; part: SymbolPart; title?: string; say?: string }

const H = Math.PI / 2
/** The way a bishop would go on a feast: from the open air, through the great door, to the foot of the altar. */
export function way(s: Shape): Station[] {
  const l = s.plan, g = l.g, west = l.west, door = west + l.front + l.portal, maze = l.corner + Math.min(l.nave - 2, Math.max(1, Math.round(l.nave * 0.55))) * g.L, aside = Math.min(1.35, g.a * 0.2)
  return [
    { x: 0, z: door + 44, yaw: 0, pitch: 0.48, hold: 7, part: 'towers' },
    { x: 0, z: door + 13, yaw: 0, pitch: 0.34, hold: 7, pace: 3, part: 'portals', title: 'Christ the door' },
    { x: aside, z: door + 1.5, yaw: 0.12, pitch: 0.42, hold: 3, part: 'portals', title: 'Three doors' },
    { x: aside, z: west - 2, yaw: 0, pitch: 0.1, hold: 1, part: 'nave' },
    { x: 0, z: west - g.L * 1.1, yaw: 0, pitch: 0.3, hold: 8, pace: 1.1, part: 'nave', title: 'The body and the people' },
    { x: 0, z: maze + 7.5, yaw: 0, pitch: 0.72, hold: 6, part: 'vault' },
    { x: 0, z: maze, yaw: Math.PI, pitch: 0.4, hold: 8, part: 'window', title: 'Holy Scripture' },
    { x: 0, z: l.corner + 2, yaw: Math.PI * 2, pitch: 0.22, hold: 2, part: 'pier' },
    { x: 0, z: 1.2, yaw: Math.PI * 2, pitch: 1.35, hold: 6, part: 'crossing' },
    { x: 0, z: 0.6, yaw: Math.PI * 2 + H, pitch: 0.4, hold: 5, part: 'plan', title: 'A body with outstretched arms' },
    { x: 0, z: -l.corner + 0.8, yaw: Math.PI * 2, pitch: 0.12, hold: 5, part: 'choir', title: 'Angels and the just' },
    { x: aside * 0.9, z: -l.corner - Math.max(1, l.choir - 1) * g.L + 3, yaw: Math.PI * 2, pitch: 0.5, hold: 8, part: 'light', title: 'The city without a sun' },
    { x: 0, z: -l.east + Math.min(5.4, l.choir * g.L * 0.4), yaw: Math.PI * 2, pitch: 0.1, hold: 14, pace: 1, part: 'altar', title: 'Christ' },
  ]
}

const ease = (t: number) => t * t * (3 - 2 * t)
export interface Pose { x: number; z: number; yaw: number; pitch: number; station: number; done: boolean }

/** Where the walker is t seconds after setting out. */
export function follow(list: Station[], t: number): Pose {
  for (let i = 0; i < list.length; i++) {
    const s = list[i], last = i === list.length - 1
    if (t < s.hold || last) return { x: s.x, z: s.z, yaw: s.yaw, pitch: s.pitch, station: i, done: last && t >= s.hold }
    t -= s.hold
    const n = list[i + 1], far = Math.hypot(n.x - s.x, n.z - s.z), long = Math.max(far / (n.pace ?? 1.7), Math.abs(n.yaw - s.yaw) / 0.5, Math.abs(n.pitch - s.pitch) / 0.28, 1.5)
    if (t < long) {
      const u = t / long, e = ease(u)
      // Eyes come down to the path while the feet are moving.
      const calm = far > 6 ? Math.sin(u * Math.PI) ** 0.8 * 0.55 : 0, pitch = s.pitch + (n.pitch - s.pitch) * e
      return { x: s.x + (n.x - s.x) * e, z: s.z + (n.z - s.z) * e, yaw: s.yaw + (n.yaw - s.yaw) * e, pitch: pitch + (0.1 - pitch) * calm, station: u < 0.6 ? i : i + 1, done: false }
    }
    t -= long
  }
  return { x: 0, z: 0, yaw: 0, pitch: 0, station: 0, done: true }
}
