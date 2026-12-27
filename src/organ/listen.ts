import type { SpaceAt, Sound } from '../sound'
import type { Plan } from '../model/plan'
import type { OrganLayout } from './layout'

/** Where one may stand to hear the organ. */
export const SEATS = { bench: 'At the keys', nave: 'In the nave', crossing: 'At the crossing', choir: 'In the choir' } as const
export type Seat = keyof typeof SEATS
export function standAt(seat: Seat, l: OrganLayout, plan: Plan) {
  const dx = Math.sin(l.turn), dz = Math.cos(l.turn), choir = -(plan.corner + plan.east) / 2
  const p = seat === 'bench' ? { x: l.at.x + dx * 1.2, z: l.at.z + dz * 1.2 } : seat === 'nave' ? { x: 0, z: l.at.z > plan.corner + plan.g.L * 2 ? (l.at.z + plan.corner) / 2 : (plan.corner + plan.west) / 2 } : seat === 'crossing' ? { x: 0, z: 0 } : { x: 0, z: choir }
  // Everyone turns towards the sound.
  return { ...p, inside: 1, yaw: Math.atan2(-(l.spot.x - p.x), -(l.spot.z - p.z)) }
}
export const placeIn = (s: Sound, space: SpaceAt | null, seat: Seat, l: OrganLayout, plan: Plan) => { if (space) s.setSpace({ ...space, spots: { ...space.spots, organ: l.spot } }); s.setPlace(standAt(seat, l, plan)) }
