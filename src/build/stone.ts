import type { BayDesign, Stone } from '../model/params'
import type { Finish, Part } from './bay'

export type SurfaceId = 'ashlar' | 'dressed' | 'web' | 'paving' | 'lead' | 'brick' | 'oak'
/** The order fixes each part's, surface's and colour's number in the packed geometry. */
export const PARTS: Part[] = ['pier', 'arcade', 'triforium', 'window', 'wall', 'vault', 'flyer', 'buttress', 'roof', 'floor', 'aisle']
export const LAYERS: SurfaceId[] = ['ashlar', 'dressed', 'web', 'paving', 'lead', 'brick', 'oak']
export const TONES = ['limestone', 'sandstone', 'brick', 'tufa', 'oak', 'lead', 'paving'] as const
export type Tone = (typeof TONES)[number]

export const surfaceFor = (stone: Stone | 'tufa', finish: Finish): SurfaceId =>
  finish === 'paving' ? 'paving' : finish === 'lead' ? 'lead' : stone === 'oak' ? 'oak' : stone === 'brick' && finish !== 'dressed' ? 'brick' : finish === 'wall' ? 'ashlar' : finish === 'web' ? 'web' : 'dressed'

export const stoneOf = (d: BayDesign, part: Part) =>
  part === 'pier' || part === 'arcade' ? d.pierStone : part === 'vault' ? d.vaultStone : part === 'buttress' || part === 'flyer' ? d.buttressStone : d.pierStone === 'oak' ? 'limestone' : d.pierStone

export const toneOf = (d: BayDesign, part: Part, finish: Finish): Tone => (finish === 'lead' || finish === 'paving' ? finish : stoneOf(d, part))

/** One number carries everything the single stone shader must know about a vertex. */
export const kindOf = (d: BayDesign, part: Part, finish: Finish) =>
  PARTS.indexOf(part) + 16 * LAYERS.indexOf(surfaceFor(stoneOf(d, part), finish)) + 256 * TONES.indexOf(toneOf(d, part, finish))
export const partOfKind = (kind: number) => PARTS[Math.round(kind) % 16]
