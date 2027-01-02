import type { Attribute } from './statues'
import type { Paint } from '../view/statueMaterials'

/** How the Crucified is shown. `simple` is the plain figure of the first churches, kept for whoever has not turned the new ones on. */
export type CorpusId = 'suffering' | 'reigning' | 'atrest'
export type CrossForm = 'gothic' | 'gemmed' | 'tree' | 'plain'
export const CROSS_PRE = 'crucified/'

/**
 * The carved figures of Christ on the Cross, in `public/statues/crucified/<id>.glb`, made by tools/statues/corpus.py. Measures are metres on a man of life size.
 * They stand on y = 0 and face +z, and the face of the cross is z = 0.
 */
export interface Corpus {
  id: CorpusId; name: string; /** For a narrow list. */ short: string; about: string; paint: Paint; attributes: Attribute[]
  /** From the lowest toe to the top of the head, and the height of the nails in the hands. */
  high: number; hand: number
  /** The middle of the head: to his left, and up. */
  head: [number, number]
  /** The slope his feet rest on: how high it starts on the face of the cross, and how far out it ends. */
  rest: [up: number, out: number]
}
const wound: Attribute = { what: 'Wound in the side', meaning: '“One of the soldiers with a spear opened his side, and immediately there came out blood and water.”', source: 'John 19:34', note: 'The text does not say which side. The right is custom.' }
const nails: Attribute = { what: 'Nails', meaning: 'Thomas would not believe until he had seen “the print of the nails”.', source: 'John 20:25', note: 'The text gives no number.' }
const brown = '#4a2f1e'

export const CRUCIFIED: Corpus[] = [
  { id: 'suffering', name: 'Christ suffering', short: 'Suffering', about: 'Gothic. He hangs in death from three nails, with his knees bent and his head fallen.', paint: { hair: brown, skin: '#d9b496', wood: '#4d3a22', leather: '#3a3634', white: '#e6dcc6' }, high: 1.75, hand: 1.66, head: [-0.07, 1.584], rest: [0.18, 0.115], attributes: [
    { what: 'Head bowed', meaning: '“And bowing his head, he gave up the ghost.”', source: 'John 19:30' },
    { what: 'Crown of thorns', meaning: '“The soldiers platting a crown of thorns, put it upon his head.”', source: 'John 19:2' }, wound, nails] },
  { id: 'reigning', name: 'Christ reigning', short: 'Reigning', about: 'Romanesque. He stands upright against the Cross, open-eyed and crowned, his feet side by side.', paint: { hair: brown, leather: '#3a3634', white: '#e6dcc6' }, high: 1.82, hand: 1.495, head: [0, 1.688], rest: [0.098, 0.22], attributes: [
    { what: 'Crown of a king', meaning: '“Jesus of Nazareth, the King of the Jews.”', source: 'John 19:19', note: 'The text has a crown of thorns. The gold one is custom, and shows who he is.' },
    { what: 'Eyes open, arms level', meaning: '“I, if I be lifted up from the earth, will draw all things to myself.”', source: 'John 12:32', note: 'The pose is custom.' }, wound, nails] },
  { id: 'atrest', name: 'Christ at rest', short: 'At rest', about: 'Renaissance. A strong body, quiet in death, with no crown.', paint: { hair: '#5a3c24', leather: '#3a3634', white: '#ece4d2' }, high: 1.765, hand: 1.61, head: [-0.046, 1.63], rest: [0.17, 0.12], attributes: [
    { what: 'Body whole', meaning: '“You shall not break a bone of him.”', source: 'John 19:36' }, wound, nails] },
]
export const corpusOf = (who: string) => (who.startsWith(CROSS_PRE) ? CRUCIFIED.find(c => c.id === who.slice(CROSS_PRE.length)) : undefined)

export const CROSSES: { id: CrossForm; name: string; /** For a narrow list. */ short: string; about: string }[] = [
  { id: 'gothic', name: 'Gothic, with gilded ends', short: 'Gothic', about: 'Oak edged in gold, and the ends opened into four leaves.' },
  { id: 'gemmed', name: 'Gold, set with stones', short: 'Jewelled', about: 'Arms that widen outward, covered in gold and jewels.' },
  { id: 'tree', name: 'Living tree', short: 'Living tree', about: 'A trunk with lopped branches that puts out new leaves.' },
  { id: 'plain', name: 'Plain timber', short: 'Plain timber', about: 'Two squared beams, pegged together.' },
]
