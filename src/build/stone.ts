import type { BayDesign, Stone } from '../model/params'
import type { Finish, Part } from './pieces'
import { PLACE_IDS, quarryAt, secondAt, STONE_KEYS, type StonePlace } from '../masonry/quarries'

export type SurfaceId = 'ashlar' | 'dressed' | 'web' | 'paving' | 'lead' | 'brick' | 'oak' | 'voussoir' | 'whole'
/** The order fixes each part's, surface's and colour's number in the packed geometry. */
export const PARTS: Part[] = ['pier', 'arcade', 'triforium', 'window', 'wall', 'vault', 'flyer', 'buttress', 'roof', 'floor', 'aisle', 'tower', 'portal', 'rose', 'crossing', 'chapel', 'fitting', 'spire', 'figure', 'stair', 'crypt', 'seat', 'altar', 'dome']
export const LAYERS: SurfaceId[] = ['ashlar', 'dressed', 'web', 'paving', 'lead', 'brick', 'oak', 'voussoir', 'whole']
const PLAIN = ['limestone', 'sandstone', 'brick', 'tufa', 'oak', 'lead', 'paving', 'gold', 'linen', 'marble', 'dark', 'wax', 'iron', 'flame', 'bronze', 'tin', 'azure', 'granite', 'milan', 'rush', 'red', 'green', 'violet'] as const
/** 'milan' is marble built in courses, as at Milan. 'marble' is a polished slab without joints. */
export type Tone = (typeof PLAIN)[number] | `place ${StonePlace}` | 'inlay'
/** After the plain colours comes each place that may have a stone of its own. Which stone that is lives in the material, so changing it cuts nothing anew. */
export const TONES: Tone[] = [...PLAIN, ...PLACE_IDS.map((p): Tone => `place ${p}`), /** The floor's second stone, where it is laid as a pattern of its own. */ 'inlay']
export const FIRST_PLACE = PLAIN.length

/** Finishes that bring their own colour, whatever the church is built of. */
const OWN: Partial<Record<Finish, Tone>> = { lead: 'lead', tile: 'brick', paving: 'paving', gold: 'gold', linen: 'linen', marble: 'marble', dark: 'dark', /* The same two cut in plain slabs, without the lozenges of the paving. */ white: 'marble', black: 'dark', wax: 'wax', iron: 'iron', timber: 'oak', flame: 'flame', bronze: 'bronze', tin: 'tin', azure: 'azure', rush: 'rush', red: 'red', green: 'green', violet: 'violet' }
export const surfaceFor = (stone: Stone | 'tufa', finish: Finish): SurfaceId =>
  finish === 'timber' || finish === 'rush' ? 'oak' : finish === 'tile' ? 'brick' : finish === 'marble' || finish === 'dark' ? 'paving' : finish in OWN && finish !== 'paving' && finish !== 'lead' ? 'web' : finish === 'paving' ? 'paving' : finish === 'lead' ? 'lead' : stone === 'oak' ? 'oak' : stone === 'brick' && (finish === 'wall' || finish === 'web') ? 'brick' : finish === 'wall' ? 'ashlar' : finish === 'web' ? 'web' : finish === 'cut' ? 'voussoir' : finish === 'whole' || finish === 'stem' || finish === 'carved' ? 'whole' : 'dressed'

export const stoneOf = (d: BayDesign, part: Part, finish?: Finish) =>
  part === 'pier' || part === 'arcade' ? d.pierStone : part === 'vault' || (part === 'dome' && finish === 'web') ? d.vaultStone : part === 'buttress' || part === 'flyer' ? d.buttressStone : d.pierStone === 'oak' ? 'limestone' : d.pierStone

/** Which of the places that may have their own stone a piece belongs to. */
export function placeOf(d: BayDesign, part: Part, finish: Finish): StonePlace | null {
  const has = (p: StonePlace) => !!d.masonry?.[STONE_KEYS[p]]
  if (part === 'floor') return finish === 'paving' ? 'floor' : null
  if (finish in OWN || finish === 'glass' || part === 'roof' || part === 'fitting' || part === 'figure' || part === 'seat' || part === 'altar') return null
  if (finish === 'shaft' || finish === 'stem') return 'shaft'
  if (finish === 'carved') return 'carving'
  if ((part === 'window' || part === 'rose') && has('tracery')) return 'tracery'
  if ((part === 'tower' || part === 'spire') && has('tower')) return 'tower'
  if (part === 'flyer' || part === 'buttress') return 'buttress'
  if (finish === 'web') return 'web'
  if (finish === 'cut' || part === 'vault' || (part === 'arcade' && finish !== 'wall')) return 'arch'
  return part === 'pier' || (part === 'crossing' && finish !== 'wall') ? 'pier' : 'wall'
}
/** The pale and dark slabs laid into the nave follow the floor's two stones. */
const inlaid = (d: BayDesign, part: Part, finish: Finish): Tone | undefined => (part !== 'floor' ? undefined : finish === 'marble' && quarryAt(d, 'floor') ? 'place floor' : finish === 'dark' && secondAt(d, 'floor') ? 'inlay' : undefined)
const ownPlace = (d: BayDesign, part: Part, finish: Finish) => { const p = placeOf(d, part, finish); return p && quarryAt(d, p) ? p : undefined }

export const toneOf = (d: BayDesign, part: Part, finish: Finish): Tone => { const p = ownPlace(d, part, finish); if (p) return `place ${p}`; const slab = inlaid(d, part, finish); if (slab) return slab; const s = stoneOf(d, part, finish); return OWN[finish] ?? (s === 'marble' ? 'milan' : s) }

/** Tracery, statues' places and furniture are cut from single stones, so no course may run across them once the stones are set out. */
const SINGLE = new Set<Part>(['window', 'rose', 'fitting', 'triforium', 'seat', 'altar'])
export const surfaceOf = (d: BayDesign, part: Part, finish: Finish): SurfaceId => inlaid(d, part, finish) ? 'whole' : surfaceFor(ownPlace(d, part, finish) ? 'limestone' : stoneOf(d, part, finish), d.masonry && finish === 'dressed' && SINGLE.has(part) ? 'whole' : finish)

/** One number carries everything the single stone shader must know about a vertex. */
export const kindOf = (d: BayDesign, part: Part, finish: Finish) =>
  PARTS.indexOf(part) + 32 * LAYERS.indexOf(surfaceOf(d, part, finish)) + 512 * TONES.indexOf(toneOf(d, part, finish))
export const partOfKind = (kind: number) => PARTS[Math.round(kind) % 32]
