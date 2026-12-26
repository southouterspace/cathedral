import { CHAPTERS, STORY, type ChapterId } from '../model/story'
import type { BorderId } from './draw'
import type { FloorId } from './floors'
import type { Surface } from './skin'

export type GroundId = 'gold' | 'night' | 'white' | 'green'
export const GROUND_NAMES: Record<GroundId, string> = { gold: 'Gold', night: 'Night blue', white: 'White', green: 'Meadow green' }
/** What was chosen for one surface, or one group of them. Plain data, kept with the design. */
export interface Placement {
  surface: string; design: string
  /** Width of a stone in millimetres. */
  tessera: number
  scale: number
  /** Metres to the right and upwards. */
  x: number; y: number
  border: BorderId; borderWidth: number; ground: GroundId
  /** How unlike each other neighbouring stones are, 0 to 1. */
  variety: number
  /** Width of the joints, as a part of a stone. */
  joint: number
  /** How far the stones lean, in degrees. */
  tilt: number
}
/** What the thread that lays the stones must know of a design. */
export interface Art {
  pattern?: 'stars' | 'garden' | 'scrolls' | 'cross' | 'plain'; floor?: FloorId
  /** A photograph made into a cartoon, under public/. */
  file?: string; frame?: boolean
  /** A picture of view/iconArt.ts. */
  scene?: string
}
export type ShelfId = 'patterns' | 'floors' | ChapterId
export interface Design {
  id: string; name: string; shelf: ShelfId
  /** Where it was used, best first. Any design may still go anywhere. */
  suits: readonly Surface['kind'][]
  art: Art
  text: string; source: string; quote?: string
  /** The real work it follows. */
  after: string
  /** Where it stands against the High Gothic of the north. */
  note: string
  start?: Partial<Placement>
}

const WALLS = 'Out of period in the north, where Gothic builders gave their pictures to glass and paint. In Rome wall mosaic was still being laid in these years.'
const GILT = 'Rare in the north. Prague Cathedral has the great example, a Last Judgment of about a million pieces of glass, finished in 1371 on a ground that was all gilded.'
const PAVING = 'In period, and rare in the north. Westminster Abbey has a pavement of this kind in porphyry, serpentine, onyx and glass, laid in 1268.'

const PATTERNS: readonly Design[] = [
  { id: 'gold', name: 'Gold ground', shelf: 'patterns', suits: ['wall', 'apse', 'vault', 'dome'], art: { pattern: 'plain' }, text: 'Saint John sees the holy city built of gold that light passes through. Mosaic gold is made almost so: a leaf of gold between two layers of glass.', source: 'Apocalypse 21:18', quote: 'the city itself pure gold like to clear glass', after: 'The gold grounds of medieval Rome and Constantinople', note: GILT },
  { id: 'cross', name: 'Jewelled cross', shelf: 'patterns', suits: ['apse', 'dome', 'wall', 'vault'], art: { pattern: 'cross' }, text: 'The cross stands in a sky of stars, set with jewels because it is the sign of victory. Saint John Chrysostom says that this is the sign the Lord promised, and that it will outshine the sun.', source: 'Matthew 24:30; John Chrysostom, Homilies on Matthew LXXVI', quote: 'And then shall appear the sign of the Son of man in heaven', after: 'Sant’Apollinare in Classe, Ravenna, consecrated in 549', note: WALLS, start: { ground: 'gold' } },
  { id: 'scrolls', name: 'Living vine', shelf: 'patterns', suits: ['apse', 'wall', 'vault'], art: { pattern: 'scrolls' }, text: 'Christ is the vine and his people are the branches. In the apse of San Clemente the vine grows from the foot of the Cross, and the inscription beneath it says that the vine is the Church.', source: 'John 15:5', quote: 'I am the vine: you the branches', after: 'San Clemente, Rome, 12th century, and Jacopo Torriti’s apse at Santa Maria Maggiore, 1295', note: 'Out of period in the north, but Torriti laid his scrolls in Rome in 1295, while the great French cathedrals were still being built.' },
  { id: 'stars', name: 'Starry heaven', shelf: 'patterns', suits: ['vault', 'dome'], art: { pattern: 'stars' }, text: 'Gold stars on deep blue turn the vault into the sky, and the psalm hears the sky praise its maker.', source: 'Psalm 18:2', quote: 'The heavens shew forth the glory of God, and the firmament declareth the work of his hands.', after: 'The mausoleum of Galla Placidia, Ravenna, about 425 to 450', note: 'Out of period as mosaic. In the north a starry vault is painted, as the restored Sainte-Chapelle shows.', start: { border: 'lines', borderWidth: 0.14 } },
  { id: 'garden', name: 'Garden of heaven', shelf: 'patterns', suits: ['vault', 'dome', 'wall'], art: { pattern: 'garden' }, text: 'Flowers great and small on a night-blue field. Scripture begins in a garden that God planted, and promises paradise again.', source: 'Genesis 2:8', quote: 'And the Lord God had planted a paradise of pleasure from the beginning', after: 'The rosettes of the north and south vaults in the mausoleum of Galla Placidia, Ravenna, about 425 to 450', note: 'Out of period: eight centuries older than the Gothic vault it would cover here.', start: { border: 'plait', borderWidth: 0.26 } },
]
const HUMBLE = 'Durandus reads the pavement as humility, and as the many whose labour holds up the Church.'
const FLOORS: readonly Design[] = [
  { id: 'quincunx', name: 'Five roundels', shelf: 'floors', suits: ['floor'], art: { floor: 'quincunx' }, text: `One great round of porphyry with four about it, bound by a single band that never breaks. ${HUMBLE}`, source: 'Durandus, Rationale I.1.28', quote: 'the pavement, which is trodden under foot, representeth the multitude, by whose labours the Church is sustained', after: 'The Cosmati pavements of Rome and of Westminster Abbey', note: PAVING },
  { id: 'roundels', name: 'Chain of roundels', shelf: 'floors', suits: ['floor'], art: { floor: 'roundels' }, text: `Discs in a line, linked by a running band. In Roman churches such chains lead up the nave to the altar. ${HUMBLE}`, source: 'Durandus, Rationale I.1.28', quote: 'the pavement, which is trodden under foot, representeth the multitude, by whose labours the Church is sustained', after: 'The Cosmati naves of Rome, 12th and 13th centuries', note: PAVING },
  { id: 'hexagons', name: 'Hexagons and triangles', shelf: 'floors', suits: ['floor'], art: { floor: 'hexagons' }, text: `Small cut stones fill the ground between the great designs. ${HUMBLE}`, source: 'Durandus, Rationale I.1.28', quote: 'the pavement, which is trodden under foot, representeth the multitude, by whose labours the Church is sustained', after: 'The filling patterns of Cosmati floors, 12th and 13th centuries', note: PAVING },
]

/** Every scene of the story of salvation, on a gold ground. The words are those of model/story.ts, which has checked them. */
const SCENES: readonly Design[] = [...new Map(STORY.flatMap(p => [p.type, p.fulfilment].map((s): [string, Design] => [s.scene, {
  id: `scene:${s.scene}`, name: s.title, shelf: p.chapter, suits: ['wall', 'vault', 'apse', 'dome'], art: { scene: s.scene },
  text: s.text.replace('The glass gives', 'The picture gives'), source: s.source, quote: s.quote, after: 'Our own drawing, from 13th-century glass, set on gold as the mosaicists of Rome and Sicily set theirs', note: WALLS,
}]))).values()]

export const DESIGNS: readonly Design[] = [...PATTERNS, ...FLOORS, ...SCENES]
export const SHELVES: readonly { id: ShelfId; name: string }[] = [{ id: 'patterns', name: 'Patterns and signs' }, { id: 'floors', name: 'Floors' }, ...(Object.keys(CHAPTERS) as ChapterId[]).map(id => ({ id, name: CHAPTERS[id].title }))]
export const designById = (id: string): Design | undefined => DESIGNS.find(d => d.id === id)

export const START: Omit<Placement, 'surface' | 'design'> = { tessera: 10, scale: 1, x: 0, y: 0, border: 'gems', borderWidth: 0.3, ground: 'gold', variety: 0.5, joint: 0.06, tilt: 8 }
/** A first placement of a design on a surface. What was already adjusted by hand is kept when only the picture changes. */
export const place = (surface: string, d: Design, was?: Placement): Placement => ({ ...START, ...d.start, ...(was && { tessera: was.tessera, variety: was.variety, joint: was.joint, tilt: was.tilt }), surface, design: d.id })
