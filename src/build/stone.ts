import type { BayDesign, Stone } from '../model/params'
import type { Finish, Part } from './pieces'

export type SurfaceId = 'ashlar' | 'dressed' | 'web' | 'paving' | 'lead' | 'brick' | 'oak' | 'voussoir' | 'whole'
/** The order fixes each part's, surface's and colour's number in the packed geometry. */
export const PARTS: Part[] = ['pier', 'arcade', 'triforium', 'window', 'wall', 'vault', 'flyer', 'buttress', 'roof', 'floor', 'aisle', 'tower', 'portal', 'rose', 'crossing', 'chapel', 'fitting', 'spire', 'figure', 'stair', 'crypt', 'seat']
export const LAYERS: SurfaceId[] = ['ashlar', 'dressed', 'web', 'paving', 'lead', 'brick', 'oak', 'voussoir', 'whole']
export const TONES = ['limestone', 'sandstone', 'brick', 'tufa', 'oak', 'lead', 'paving', 'gold', 'linen', 'marble', 'dark', 'wax', 'iron', 'flame', 'bronze', 'tin', 'azure', 'granite', 'milan', 'rush'] as const
/** 'milan' is marble built in courses, as at Milan. 'marble' is a polished slab without joints. */
export type Tone = (typeof TONES)[number]

/** Finishes that bring their own colour, whatever the church is built of. */
const OWN: Partial<Record<Finish, Tone>> = { lead: 'lead', paving: 'paving', gold: 'gold', linen: 'linen', marble: 'marble', dark: 'dark', wax: 'wax', iron: 'iron', timber: 'oak', flame: 'flame', bronze: 'bronze', tin: 'tin', azure: 'azure', rush: 'rush' }
export const surfaceFor = (stone: Stone | 'tufa', finish: Finish): SurfaceId =>
  finish === 'timber' || finish === 'rush' ? 'oak' : finish === 'marble' || finish === 'dark' ? 'paving' : finish in OWN && finish !== 'paving' && finish !== 'lead' ? 'web' : finish === 'paving' ? 'paving' : finish === 'lead' ? 'lead' : stone === 'oak' ? 'oak' : stone === 'brick' && (finish === 'wall' || finish === 'web') ? 'brick' : finish === 'wall' ? 'ashlar' : finish === 'web' ? 'web' : finish === 'cut' ? 'voussoir' : finish === 'whole' ? 'whole' : 'dressed'

export const stoneOf = (d: BayDesign, part: Part) =>
  part === 'pier' || part === 'arcade' ? d.pierStone : part === 'vault' ? d.vaultStone : part === 'buttress' || part === 'flyer' ? d.buttressStone : d.pierStone === 'oak' ? 'limestone' : d.pierStone

export const toneOf = (d: BayDesign, part: Part, finish: Finish): Tone => { const s = stoneOf(d, part); return OWN[finish] ?? (s === 'marble' ? 'milan' : s) }

/** Tracery, statues' places and furniture are cut from single stones, so no course may run across them once the stones are set out. */
const SINGLE = new Set<Part>(['window', 'rose', 'fitting', 'triforium', 'seat'])
export const surfaceOf = (d: BayDesign, part: Part, finish: Finish): SurfaceId => surfaceFor(stoneOf(d, part), d.masonry && finish === 'dressed' && SINGLE.has(part) ? 'whole' : finish)

/** One number carries everything the single stone shader must know about a vertex. */
export const kindOf = (d: BayDesign, part: Part, finish: Finish) =>
  PARTS.indexOf(part) + 32 * LAYERS.indexOf(surfaceOf(d, part, finish)) + 512 * TONES.indexOf(toneOf(d, part, finish))
export const partOfKind = (kind: number) => PARTS[Math.round(kind) % 32]
