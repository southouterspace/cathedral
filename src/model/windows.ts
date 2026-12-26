import type { Plan } from './plan'
import { pickStory, STORY, type StoryPair } from './story'

/** One aisle window that tells part of the story. Its partner stands straight across the nave. */
export interface StoryWindow { x: number; z: number; side: 'type' | 'fulfilment'; pairs: string[]; layer: number }

/** The four pairs too great for the aisles: over the altar, in the wheel, and in the two arms. */
export const CLIMAX = { altar: 'serpent', rose: 'son-of-man', south: 'eve', north: 'tabernacle' } as const
const lifted: readonly string[] = Object.values(CLIMAX)
/** Scenes that a window can hold and still be read from the nave. */
export const HOLDS = 4

/** Rows of windows from the west door to the altar, as distances west of the crossing. */
export const rows = (l: Plan) => [...Array.from({ length: l.nave }, (_, i) => l.corner + (l.nave - i - 0.5) * l.g.L), ...Array.from({ length: l.choir }, (_, i) => -(l.corner + (i + 0.5) * l.g.L))]

/** The pairs that hang in each row, in order, spread as evenly as they go. */
export function hang(count: number): StoryPair[][] {
  const room = Math.min(STORY.length - lifted.length, count * HOLDS)
  const list = pickStory(STORY.length).filter(p => !lifted.includes(p.id)), keep = new Set([...list].sort((a, b) => a.rank - b.rank).slice(0, room).map(p => p.id)), told = list.filter(p => keep.has(p.id))
  return Array.from({ length: count }, (_, i) => told.slice(Math.round((i * told.length) / count), Math.round(((i + 1) * told.length) / count)))
}

/** The Old Testament stands on the north and its fulfilment on the south, in the sun, so that a visitor walking to the altar has the promise on one hand and the answer on the other. */
export function storyWindows(l: Plan): StoryWindow[] {
  const at = rows(l), sets = hang(at.length), x = l.g.outer
  return (['type', 'fulfilment'] as const).flatMap((side, s) => at.map((z, i) => ({ x: s ? x : -x, z, side, pairs: sets[i].map(p => p.id), layer: s * at.length + i })))
}
