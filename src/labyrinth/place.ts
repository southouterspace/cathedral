import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import type { Maze } from './design'
import { mazeOf } from './library'

/** The font stands in the last bay but one of a long nave, and keeps its own ground. */
const FONT = { bays: 0.62, clear: 1.9 }
export interface Lying { /** Half its width, or 0 where there is none. */ r: number; z: number; maze: Maze; /** How far its middle may be moved along the nave. */ from: number; to: number; /** The widest that the church has room for, across. */ most: number }
/** Where the labyrinth lies on the axis of the church, and how far it reaches. */
export function labyrinthAt(d: BayDesign, l: Plan): Lying {
  const maze = mazeOf(d.maze), g = l.g, wide = Math.min((g.a - g.D * 0.62) * 0.96, g.a), usual = l.corner + Math.min(l.nave - 2, Math.max(1, Math.round(l.nave * 0.55))) * g.L, none = d.labyrinth !== 'yes'
  if (maze.place === 'crossing') {
    // The steps up over a columned crypt come forward into the crossing.
    const back = l.crypt?.kind === 'hall' ? Math.max(-g.a, l.crypt.start) + 0.3 : -g.a, half = Math.min(wide, (g.a - back) / 2), r = Math.min(maze.size === null ? 6.45 : maze.size / 2, half), z = Math.max(0, back + r)
    return { r: none || half < 1 ? 0 : r, z, maze, from: z, to: z, most: half * 2 }
  }
  const r = Math.min(maze.size === null ? 6.45 : maze.size / 2, wide), from = g.a + r + 0.4, to = Math.max(from, (l.nave > 3 ? l.west - g.L * FONT.bays - FONT.clear : l.west - 0.6) - r)
  return { r: none ? 0 : r, z: maze.along === null ? usual : from + (to - from) * maze.along, maze, from, to, most: wide * 2 }
}
