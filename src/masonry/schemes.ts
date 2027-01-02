import type { Dress, Dresses } from './dress'
import { NO_DRESS } from './dress'
import { NO_STONES, type StonePlace, type Stones } from './quarries'

export interface Scheme { id: string; name: string; note: string; source?: string; stones: Partial<Stones>; dress: Partial<Record<StonePlace, Partial<Dress>>> }
const W = 'https://en.wikipedia.org/wiki/'
/** Whole churches in two or three stones, to begin from. Each follows what its page says of the stone, and is no survey of it. */
export const SCHEMES: Scheme[] = [
  { id: 'siena', name: 'Siena', note: 'White and greenish-black marble in stripes, on walls and piers alike.', source: W + 'Siena_Cathedral', stones: { stoneWall: 'carrara', stonePier: 'carrara', stoneShaft: 'carrara', stoneArch: 'carrara', stoneWeb: 'carrara', stoneButtress: 'carrara' }, dress: { wall: { with: 'siena-dark' }, pier: { with: 'siena-dark' }, shaft: { with: 'siena-dark' }, arch: { with: 'siena-dark' }, buttress: { with: 'siena-dark' } } },
  { id: 'orvieto', name: 'Orvieto', note: 'White travertine and blue-grey basalt, in turn.', source: W + 'Orvieto_Cathedral', stones: { stoneWall: 'travertine', stonePier: 'travertine', stoneShaft: 'travertine', stoneButtress: 'travertine', stoneArch: 'travertine' }, dress: { wall: { with: 'orvieto' }, pier: { with: 'orvieto' }, shaft: { with: 'orvieto', polish: 'no' }, buttress: { with: 'orvieto' } } },
  { id: 'florence', name: 'Florence', note: 'White marble, with arches and shafts in green.', source: 'https://www.stoneworld.com/articles/86323-stone-grandeur-beneath-the-dome', stones: { stoneWall: 'carrara', stonePier: 'carrara', stoneShaft: 'prato', stoneArch: 'prato', stoneTracery: 'candoglia', stoneWeb: 'carrara', stoneButtress: 'carrara' }, dress: { buttress: { with: 'prato', every: 4 } } },
  { id: 'vezelay', name: 'Vézelay', note: 'Light and dark limestone by turns, here in every arch.', source: 'https://www.thegeographicalcure.com/post/vezelay-abbey', stones: { stoneWall: 'lutetian', stonePier: 'lutetian', stoneArch: 'lutetian', stoneButtress: 'lutetian', stoneWeb: 'lutetian' }, dress: { arch: { with: 'ham' } } },
  { id: 'salisbury', name: 'Salisbury', note: 'Dark polished shafts against pale walls.', source: 'https://bathgeolsoc.org.uk/journal/articles/2012/2012_Salisbury_Cathedral_Rocks.pdf', stones: { stoneWall: 'caen', stonePier: 'caen', stoneShaft: 'purbeck', stoneArch: 'caen', stoneWeb: 'kent-tufa', stoneButtress: 'caen' }, dress: {} },
]
export const inScheme = (s: Scheme): Stones & { dress: Dresses } => ({ ...NO_STONES, ...s.stones, dress: Object.fromEntries((Object.keys(NO_DRESS) as StonePlace[]).map(p => [p, { ...NO_DRESS[p], ...s.dress[p] }])) as unknown as Dresses })
