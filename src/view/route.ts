import type { Shape } from '../build/pack'
import type { Placement } from '../mosaic/library'
import { pairOfScene, type StoryPair } from '../model/story'
import { asMet } from '../model/glazing'
import { rows } from '../model/windows'
import { picturesFor } from './programme'

/** A place on the walk from the west door to the altar, with the pictures on either hand in the order they are met. */
export interface Stage { id: string; z: number; arm: 'nave' | 'choir'; north: string[]; south: string[] }
/** Two names of one picture, and works of mosaic that show what a scene of the story shows. */
const SAME: Record<string, string> = { ark: 'noe-ark', 'star-of-jacob': 'magi', 'real-vine': 'crucifixion', 'real-pantocrator': 'majesty' }
export const one = (id: string) => SAME[id] ?? id
/** The scenes of the story that a mosaic shows. */
export const sceneOf = (design: string) => one(design.replace(/^scene:/, ''))
/** The scenes on one surface, in the order they are met by someone going east. On the south the left hand is the farther one. */
export const scenesOn = (m: Placement, south: boolean) => { const l = [m.design, ...(m.beside ? [m.beside] : [])].map(sceneOf); return south ? l.reverse() : l }
export const storyOnly = (l: readonly string[]) => [...new Set(l.map(one))].filter(x => pairOfScene(x))
export const sideOf = (p: StoryPair, scene: string) => (p.type.scene === scene ? 'type' : 'fulfilment') as 'type' | 'fulfilment'

/** Every row of aisle windows from the west door to the altar, as they are now. */
export function stages(s: Shape, chosen = ''): Stage[] {
  const at = rows(s.plan), shown = (side: 'type' | 'fulfilment', i: number) => { const w = s.story.find(w => w.side === side && w.layer % at.length === i); return w ? storyOnly(asMet(s.windows.aisle, picturesFor(s, 'aisle', w.layer, chosen), side === 'fulfilment')) : [] }
  return at.map((z, i) => { const nave = i < s.plan.nave; return { id: nave ? `nave ${s.plan.nave - i + 1}` : `choir ${i - s.plan.nave + 2}`, z, arm: nave ? 'nave' : 'choir', north: shown('type', i), south: shown('fulfilment', i) } })
}
/** What stands over the altar: in the window on the axis, and on the vault. */
export const overAltar = (s: Shape, chosen = '', mosaic: readonly Placement[] = []) => storyOnly([...picturesFor(s, 'apse', (s.plan.sides - 1) / 2, chosen), ...mosaic.filter(m => m.surface === 'apse vault').map(m => sceneOf(m.design))])
