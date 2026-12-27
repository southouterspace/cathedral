import type { Plan } from '../model/plan'
import { fitOf, type ChapelsDesign } from './design'
import { LEAST, squeeze, TOMB } from './fit'

/** The bare length of a side wall in a chapel of the apse, between its mouth and its first shaft. */
export const bare = (l: Plan) => l.straight + 0.05 - 0.37

/** What was asked for and has no room, in words. */
export function missing(l: Plan, c: ChapelsDesign): string[] {
  if (!l.chapels) return []
  const long = bare(l), all = Array.from({ length: l.sides }, (_, i) => fitOf(c, i + 1)), out: string[] = []
  if (all.some(f => f.statues !== 'none' && squeeze(f, long) < LEAST)) out.push(`The side walls of the chapels are ${long.toFixed(1)} m long, too short for these niches. Make the niches narrower, or the chapels deeper.`)
  if (all.some(f => f.tomb === 'yes') && long < TOMB) out.push(`A tomb needs ${TOMB.toFixed(1)} m of bare wall. These chapels have ${Math.max(0, long).toFixed(1)} m, so none is built. Deeper chapels would have room.`)
  return out
}
