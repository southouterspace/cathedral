import { domeOf } from '../dome/dome'
import { besideOf, ladyOf } from '../chapels/beside'
import { cryptOf } from '../chapels/crypt'
import { bayOf, derive, m, type BayDesign } from './params'

/**
 * Where everything stands on the ground, in metres. x is south, z is west, and the crossing is the origin. The first bay
 * of every arm is as long as the aisles are wide, because the aisles of two arms meet there.
 */
export function lay(d: BayDesign) {
  const g = derive(d), whole = (v: number, least: number) => Math.max(least, Math.round(v))
  const nave = whole(d.naveBays, 1), choir = whole(d.choirBays, 0), transept = whole(d.transeptBays, 0), sides = whole(d.apseSides, 3)
  const corner = g.a + g.A, west = corner + nave * g.L, south = corner + transept * g.L, east = corner + choir * g.L
  const half = Math.PI / (2 * sides), apothem = g.a * Math.cos(half), side = 2 * g.a * Math.sin(half), ring = corner * Math.cos(half), ringHalf = corner * Math.sin(half)
  // Chapels open between the buttresses of the apse.
  const open = Math.max(0.6, ringHalf - 0.8), chapelR = open + 0.2, straight = chapelR * 0.55 * d.chapelDepth, chapels = d.chapelDepth > 0.05
  const towerIn = g.a, towerOut = g.outer + 0.95, front = 2.3, towerHalf = (towerOut - towerIn) / 2, towerMid = (towerOut + towerIn) / 2
  // `round` is how far the other chapels reach, and `far` is the end of a Lady chapel that may be longer.
  const lady = ladyOf(d, chapelR), round = east + ring + (chapels ? 0.55 + straight + chapelR + 0.9 : 0.6), far = round + (chapels ? lady.long : 0)
  return {
    /** The dome over the crossing, if there is one. */
    dome: domeOf(d, g),
    g, nave, choir, transept, sides, corner, west, south, east, half, apothem, side, ring, ringHalf, open, chapelR, straight, chapels, lady, beside: besideOf(d, g, nave, choir), crypt: cryptOf(d, { g, corner, choir, east, apothem, ring, open, half, sides, nave, west }), round, far, front, towerIn, towerOut, towerHalf, towerMid,
    towerTop: Math.max(g.wallTop + 4, m(d.towerHeight)), spire: m(d.spireHeight), portal: m(d.portalDepth), length: west + front + far,
    /** The bays that differ from the common one. */
    cornerBay: bayOf(d, g.A), apseBay: bayOf(d, side, { a: apothem, va: apothem - g.tw / 2, outer: ring }),
  }
}
export type Plan = ReturnType<typeof lay>

/** Every pier that stands clear of a wall: x, z and radius. */
export function piers(d: BayDesign, l = lay(d)): [number, number, number][] {
  const out: [number, number, number][] = [], { a, L, D } = l.g, both = [1, -1], R = D * 0.75
  for (const x of both) for (const z of both) out.push([x * a, z * a, R * d.crossingPier])
  for (const x of both) {
    for (let i = 0; i <= l.nave; i++) out.push([x * a, l.corner + i * L, R])
    for (let i = 0; i <= l.choir; i++) out.push([x * a, -(l.corner + i * L), R])
    for (let i = 0; i <= l.transept; i++) for (const z of both) out.push([x * (l.corner + i * L), z * a, R])
  }
  for (let i = 1; i < l.sides; i++) { const f = i * 2 * l.half; out.push([a * Math.cos(f), -l.east - a * Math.sin(f), R]) }
  return out
}
