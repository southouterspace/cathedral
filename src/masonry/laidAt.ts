import { isPolished } from './dress'
import type { MasonryDesign } from './design'
import { quarryAt, secondAt, type Quarry, type StonePlace } from './quarries'

export interface Sort { q: Quarry; polished: boolean }
/** The stones of one place as they are seen: a stone only shines if it takes a polish and was given one. */
export function laidAt(m: MasonryDesign, place: StonePlace): { first: Sort; second?: Sort } | undefined {
  const q = quarryAt({ masonry: m }, place); if (!q) return undefined
  const rubbed = isPolished(m.dress[place], place), sort = (s: Quarry): Sort => ({ q: s, polished: rubbed && !!s.shine }), b = secondAt({ masonry: m }, place)
  return { first: sort(q), second: b && sort(b.q) }
}
