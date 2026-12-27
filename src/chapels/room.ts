import type { Plan } from '../model/plan'
import { fits, roomBeside, SMALL } from './beside'
import { fitOf, keyOf, type ChapelsDesign } from './design'
import { LEAST, squeeze, TOMB } from './fit'

/** The bare length of a side wall in a chapel of the apse, between its mouth and its first shaft. */
export const bare = (l: Plan) => l.straight + 0.05 - 0.37

/** What was asked for and has no room, in words. */
export function missing(l: Plan, c: ChapelsDesign, crypt: unknown = null): string[] {
  const out: string[] = typeof crypt === 'string' ? [crypt] : [], room = roomBeside(l.g)
  if (c.side !== 'none') {
    if (!fits(room)) out.push(`Chapels between the buttresses need ${(SMALL.half * 2).toFixed(1)} m of width and ${SMALL.deep.toFixed(1)} m of depth. These would be ${Math.max(0, room.half * 2).toFixed(1)} m by ${Math.max(0, room.x1 - room.x0).toFixed(1)} m. Longer bays, or deeper and narrower buttresses, would make room.`)
    else if (!l.beside || (c.side === 'both' && !(l.beside.nave[1] && l.beside.choir[1]))) out.push('The bay beside the transept and the bay under the west towers cannot take a chapel, and here that leaves none for part of the church.')
  }
  if (!l.chapels) { if (c.lady) out.push('The Lady chapel can only be longer where there are chapels round the apse. Give them some depth under Plan.'); return out }
  const long = bare(l), all = Array.from({ length: l.sides }, (_, i) => fitOf(c, i + 1))
  if (all.some(f => f.statues !== 'none' && squeeze(f, long) < LEAST)) out.push(`The side walls of the chapels are ${long.toFixed(1)} m long, too short for these niches. Make the niches narrower, or the chapels deeper.`)
  if (all.some(f => f.tomb === 'yes') && long < TOMB) out.push(`A tomb needs ${TOMB.toFixed(1)} m of bare wall. These chapels have ${Math.max(0, long).toFixed(1)} m, so none is built. Deeper chapels would have room.`)
  return out
}

/** The chapels between the buttresses, with the name each goes by, from the west towards the altar and south before north. */
export function besides(l: Plan): { key: string; name: string }[] {
  const b = l.beside; if (!b) return []
  const run = (arm: 'nave' | 'choir', [from, to]: [number, number]) => (['south', 'north'] as const).flatMap(side => Array.from({ length: to - from }, (_, k) => { const i = arm === 'nave' ? to - 1 - k : from + k; return { key: keyOf(arm, side, i), name: `${arm === 'nave' ? 'Nave' : 'Choir'}, bay ${i + 2}, ${side} side` } }))
  return [...run('nave', b.nave), ...run('choir', b.choir)]
}
