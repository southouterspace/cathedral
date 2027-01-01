import { chestOf, type Chest } from './action'
import type { Division, OrganDesign, Stand } from './design'

/** A chest in its place in the case. `x` runs across, `z` back from the front, which is 0, and `y` up from the floor of the organ. Its top is at `y`. */
export interface Placed { division: Division; stand: Stand; chest: Chest; x0: number; x1: number; z0: number; z1: number; y: number; part?: string }
export interface Inside {
  placed: Placed[]
  /** Boards to walk on between the chests, for the tuner. */
  walks: { z0: number; z1: number; y: number }[]
  /** How deep the case must be for what stands in it, and the height that its highest pipes reach. */
  deep: number; reach: number
  /** How much wider the widest row of chests is than the case, or nothing. */
  over: number
}
/** Room for a tuner to stand, and between the front pipes and the first chest. */
const WALK = 0.45, FRONT = 0.28
export const standOf = (o: OrganDesign, d: Division, back: boolean): Stand => {
  const s = d.stand ?? (d.id === 'back' ? 'rail' : d.id === 'breast' ? 'breast' : d.id === 'upper' || d.id === 'swell' || d.id === 'echo' ? 'above' : d.id === 'pedal' ? 'sides' : 'front')
  return s === 'rail' && !back ? 'behind' : s
}

/** Sets every chest in a case of this width and height. The pipes longer than eight feet are left to the front, the sides and the back wall. */
export function furnish(o: OrganDesign, c: { width: number; impost: number; height: number }, back: boolean): Inside {
  const placed: Placed[] = [], walks: Inside['walks'] = [], chests = o.divisions.filter(d => d.stops.length).map(d => ({ d, s: standOf(o, d, back), c: chestOf(o, d) })), W = c.width - 0.3; let over = 0, reach = 0
  const of = (...s: Stand[]) => chests.filter(x => s.includes(x.s)), y0 = c.impost
  /** One row behind another, from the front to the back. A chest too long for the case is halved, and its halves stand one behind the other. */
  const rows = (list: typeof chests, y: number, wide: number, start: number) => {
    let z = start
    list.forEach(x => {
      const halves = x.c.length > wide && x.c.length / 2 <= wide ? 2 : 1, len = x.c.length / halves; over = Math.max(over, len - wide)
      for (let i = 0; i < halves; i++) { if (z > start) { walks.push({ z0: z, z1: z + WALK, y }); z += WALK } placed.push({ division: x.d, stand: x.s, chest: x.c, x0: -len / 2, x1: len / 2, z0: z, z1: z + x.c.depth, y, ...(halves > 1 ? { part: i ? 'treble' : 'bass' } : {}) }); z += x.c.depth }
      reach = Math.max(reach, y + x.c.tall)
    })
    return z
  }
  const main = of('front', 'behind').sort((a, b) => (a.s === 'front' ? 0 : 1) - (b.s === 'front' ? 0 : 1)), longest = Math.max(0, ...main.map(x => Math.min(W, x.c.length))), sides = of('sides')
  // The pedal stands at either side where there is room, C sharp to the right. Otherwise it goes behind.
  const spare = (W - longest) / 2, beside = sides.filter(x => spare > 0.5 && x.c.length / 2 <= 4), behind = sides.filter(x => !beside.includes(x))
  let deep = rows([...main, ...behind], y0, W, FRONT)
  for (const x of beside) {
    // At the sides a chest stands end on, and its channels run across.
    const len = x.c.length / 2, wide = Math.min(spare - 0.1, x.c.depth), z1 = FRONT + Math.max(len, (len * x.c.depth) / wide)
    for (const e of [-1, 1]) { const a = W / 2 - wide, b = W / 2; placed.push({ division: x.d, stand: 'sides', chest: x.c, x0: e < 0 ? -b : a, x1: e < 0 ? -a : b, z0: FRONT, z1, y: Math.min(y0, 0.9), part: e < 0 ? 'C side' : 'C sharp side' }) }
    deep = Math.max(deep, z1); reach = Math.max(reach, Math.min(y0, 0.9) + x.c.tall)
  }
  const high = of('above'); if (high.length) deep = Math.max(deep, rows(high, y0 + Math.max(1.2, ...main.filter(x => x.s === 'front').map(x => x.c.tall)) + 0.45, W, FRONT))
  const low = of('breast'); if (low.length) deep = Math.max(deep, rows(low, Math.max(2, y0 - 0.9), W, 0.15))
  for (const x of of('rail')) placed.push({ division: x.d, stand: 'rail', chest: x.c, x0: -x.c.length / 2, x1: x.c.length / 2, z0: 0.15, z1: 0.15 + x.c.depth, y: 0.75 })
  return { placed, walks, deep: deep + 0.25, reach, over }
}
