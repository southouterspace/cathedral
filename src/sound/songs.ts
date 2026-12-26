/** A chant as real singers recorded it, cut where they breathe. */
export interface Song {
  id: string; title: string; about: string
  /** Who sings, and under which licence. It is shown while they are heard. */
  credit: string
  /** How loud to play it, and how much of the building's echo to add to that of the church it was recorded in. */
  level: number; send: number
  /** Stretches in order, with the seconds from the start of each to the start of the next. */
  clips: { url: string; next: number }[]
  /** Which melody in chants.ts the organ gives out beforehand, how many of its lines, and where the singers place the note C. */
  organ?: { piece: number; lines: number; doh: number }
}

const URLS = import.meta.glob<string>('./recorded/*-[0-9]*.mp3', { eager: true, query: '?url', import: 'default' })
const cut = (name: string, ...secs: number[]) => secs.map((next, i) => ({ url: URLS[`./recorded/${name}-${i + 1}.mp3`], next }))

/** What the choir sings, in turn. The makers of each recording are listed in full in credits.ts. */
export const SONGS: Song[] = [
  {
    id: 'veni-creator', title: 'Veni Creator Spiritus', clips: cut('veni-creator', 27.98), level: 1, send: 0.75, organ: { piece: 0, lines: 1, doh: 265 },
    about: 'Hymn to the Holy Ghost, ninth century, usually credited to Rabanus Maurus. Sung at Pentecost and at the consecration of churches. This is its first verse.',
    credit: 'Sung by Membeth, Wikimedia Commons, public domain',
  },
  {
    id: 'silos', title: 'Hymn of the monks of Silos', clips: cut('silos', 19.95, 20.05, 20.1, 29.35), level: 1.35, send: 0.45,
    about: 'Four verses and an Amen, sung by the monks at prayer in the abbey of Santo Domingo de Silos, Spain, where the cloister dates from around 1100. The recording does not name the hymn.',
    credit: 'Recorded at Silos by Suso_Ramallo, Freesound, CC BY 4.0',
  },
  {
    id: 'kyrie-vespers', title: 'Kyrie eleison', clips: cut('kyrie', 38.4), level: 1, send: 0.5,
    about: 'The Greek plea for mercy, as it is sung near the end of vespers.',
    credit: 'Schola Gregoriana of the Pallottine Seminary, Ołtarzew, conducted by Fr Dariusz Smolarek, CC BY-SA 3.0',
  },
]
