import type { BayDesign, Dims } from '../model/params'

/** Which arms have chapels between their buttresses, and how many bays the Lady chapel is long beyond the others. */
export type Side = 'none' | 'nave' | 'choir' | 'both'
/** The rooms between the buttresses, in the space of an aisle bay: from x0, behind the old outer wall, to the face of the new one at x1, and `half` to either side. */
export interface Beside { x0: number; x1: number; half: number; /** Bays that have one, counted from the crossing: the first, and the one after the last. */ nave: [number, number]; choir: [number, number] }

/** Stone laid against each buttress, deep enough for a niche. */
export const SKIN = 0.44
/** The new outer wall, and how far it stands back from the face of the buttresses. */
export const OUTER = 0.7, BACK = 0.15
/** The least room worth building: half its width, and its depth. */
export const SMALL = { half: 1.25, deep: 1.9 }

export const roomBeside = (g: Dims) => ({ x0: g.outer + g.outerWall / 2, x1: g.outer + g.bd - BACK - OUTER, half: (g.L - g.bw) / 2 - SKIN })
export const fits = ({ x0, x1, half }: ReturnType<typeof roomBeside>) => half >= SMALL.half && x1 - x0 >= SMALL.deep

/** The bays next to the transepts are left alone, because the great corner buttresses stand there, and so is the bay under the west towers. */
export function besideOf(d: BayDesign, g: Dims, nave: number, choir: number): Beside | null {
  const side = d.chapels?.side ?? 'none', room = roomBeside(g); if (side === 'none' || !fits(room)) return null
  const run = (on: boolean, n: number): [number, number] => (on && n > 1 ? [1, n] : [0, 0]), out = { ...room, nave: run(side !== 'choir', nave - 1), choir: run(side !== 'nave', choir) }
  return out.nave[1] || out.choir[1] ? out : null
}
/** Whether the aisle bay in the middle of z opens into one, on either side of the church. */
export function opensAt(l: { beside: Beside | null; corner: number; g: Dims }, z: number) {
  if (!l.beside) return false
  const [from, to] = z > 0 ? l.beside.nave : l.beside.choir, i = (Math.abs(z) - l.corner) / l.g.L - 0.5
  return i > from - 0.5 && i < to - 0.5
}
/** The bays of the Lady chapel before its round end: how many, how long each is, and all together. */
export function ladyOf(d: BayDesign, chapelR: number) { const n = Math.min(3, Math.max(0, Math.round(d.chapels?.lady ?? 0))), bay = chapelR * 1.3; return { n, bay, long: n * bay } }
