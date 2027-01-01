import type { CoursePage } from '../../guide/Course'
import { CHANTS, read, sing } from '../../sound/chants'
import { stop, type DivisionId, type OrganDesign } from '../design'
import type { Act } from '../engine'
import type { Seat } from '../listen'

/** A small organ to learn on. It is never put in the church. */
export const TEACH: OrganDesign = {
  style: 'north', place: 'west', a: 440, temper: 'vallotti', wind: 75, bellows: 6, bellowsArea: 4, give: 0,
  divisions: [
    { id: 'great', name: 'Great', from: 36, to: 91, stops: ([['principal', 16], ['principal', 8], ['principal', 4], ['quint', 2.667], ['principal', 2], ['gedackt', 8], ['gambe', 8], ['trumpet', 8]] as const).map(([k, f]) => ({ ...stop(k, f), id: `${k}${Math.floor(f)}` })).concat({ ...stop('mixture', 1.333, 'Mixture', { ranks: 4 }), id: 'mixture' }) },
    { id: 'swell', name: 'Swell', from: 36, to: 91, boxed: true, stops: [{ ...stop('principal', 8), id: 's8' }, { ...stop('principal', 4), id: 's4' }, { ...stop('oboe', 8), id: 'soboe' }] },
    { id: 'pedal', name: 'Pedal', from: 36, to: 65, stops: [{ ...stop('bourdon', 16), id: 'p16' }, { ...stop('principal', 8), id: 'p8' }, { ...stop('posaune', 16), id: 'preed' }] },
  ],
  couplers: [{ on: 'great', adds: 'swell' }], case: { towers: 5, middle: 'high', front: 16, crown: 'pinnacles', wings: false, gilding: 0.3, carving: 0.5, back: false },
}
const order = { draw: 0, box: 0, off: 1, on: 2 }, ready = (a: Act[]) => a.sort((x, y) => x.at - y.at || order[x.do] - order[y.do])
const draw = (at: number, ...stops: string[]): Act => ({ at, do: 'draw', stops, couplers: [] })
const hold = (at: number, long: number, keys: number[], div: DivisionId = 'great'): Act[] => keys.flatMap(key => [{ at, do: 'on' as const, div, key }, { at: at + long, do: 'off' as const, div, key }])
/** The first line of the hymn to the Holy Spirit, one voice. */
function veni(at: number, div: DivisionId = 'great', up = 0) {
  const c = CHANTS.find(q => /veni creator/i.test(q.title)) ?? CHANTS[0], { notes, length } = sung(c.verses[0], c.clef)
  return { acts: notes.flatMap(n => hold(at + n.at, Math.max(0.1, n.dur - 0.03), [60 + up + 12 * Math.floor(n.step / 7) + [0, 2, 4, 5, 7, 9, 11][((n.step % 7) + 7) % 7] - (n.flat ? 1 : 0)], div)), end: at + length }
}
function sung(verse: string, clef: 3 | 4) { return sing(read(verse, clef)[0]) }
/** F, then C: the close that every Amen is sung to. */
const amen = (at: number, div: DivisionId = 'great', long = 1.8) => [...hold(at, long - 0.06, [53, 60, 65, 69], div), ...hold(at + long, long * 1.5, [48, 60, 64, 67], div)]
const line = (...stops: string[]) => { const v = veni(0.1); return ready([draw(0, ...stops), ...v.acts, ...amen(v.end + 0.3)]) }

export interface Hear { say: string; acts: () => Act[]; organ?: OrganDesign; seat?: Seat }
export type PictureId = 'parts' | 'pipe' | 'lengths' | 'families' | 'chorus' | 'keyboards' | 'wind' | 'circle' | 'room'
export interface Lesson extends CoursePage { hear: Hear[]; picture: PictureId }

export const LESSONS: Lesson[] = [
  { id: 'why', name: 'What it is for', title: 'An organ serves prayer', line: 'It carries the song of the people, and speaks where words stop.', picture: 'parts',
    source: { quote: 'The glorification of God and the strengthening of faith.', text: 'Benedict XVI, blessing an organ at Regensburg, 2006', url: 'https://www.ewtn.com/catholicism/library/regensburg-organ-blessing-address-13-september-6185' },
    more: ['So judge every choice by one question: does it help these people to pray? Singing comes first. Saint Pius X asked that the organ “merely sustain and never oppress it”.', 'Benedict XVI also saw the Church in it: many pipes and voices must form a unity, and a patient hand keeps bringing them back into tune.'],
    hear: [{ say: 'Lead a hymn', acts: () => line('principal8', 'principal4', 'principal2') }] },
  { id: 'pipe', name: 'A pipe', title: 'A pipe is a voice with one note', line: 'Wind enters at the foot and sings at the mouth.', picture: 'pipe',
    more: ['Most are flue pipes: the wind strikes a lip, as in a whistle. Nothing moves but air.', 'The others are reeds: a brass tongue beats, as in a clarinet, and the tube above makes it round and loud.', 'One pipe gives one note at one loudness. That is why an organ needs thousands.'],
    hear: [{ say: 'Flue pipe', acts: () => ready([draw(0, 'principal8'), ...hold(0.1, 2.5, [60])]) }, { say: 'Reed pipe', acts: () => ready([draw(0, 'trumpet8'), ...hold(0.1, 2.5, [60])]) }] },
  { id: 'feet', name: 'Length', title: 'Longer pipes sound lower', line: 'Twice as long is one octave down. Stops are named by their longest pipe, in feet.', picture: 'lengths',
    more: ['An 8-foot stop sounds where you sing. A 16 is an octave below, a 4 an octave above.', 'You always build upon 8 feet. The others make it deep or bright.'],
    hear: [16, 8, 4, 2].map(f => ({ say: `${f} feet`, acts: () => ready([draw(0, `principal${f}`), ...hold(0.1, 2.2, [48])]) })) },
  { id: 'families', name: 'Four voices', title: 'Every stop is one of four voices', line: 'Width, metal and mouth make the difference.', picture: 'families',
    more: ['Principals are the organ’s own voice, and lead singing. Begin with them.', 'Flutes are wide and gentle. Strings are narrow and soft. Both are for quiet prayer.', 'Reeds are for feasts. A few go a long way.'],
    hear: [['Principal', 'principal8'], ['Flute', 'gedackt8'], ['String', 'gambe8'], ['Reed', 'trumpet8']].map(([say, id]) => ({ say, acts: () => line(id) })) },
  { id: 'chorus', name: 'The chorus', title: 'Small pipes light up the large ones', line: 'Stack principals at 8, 4, 2⅔ and 2 feet, and crown them with a mixture.', picture: 'chorus',
    more: ['This stack is the heart of any organ. Add it from the bottom and leave out no step.', 'The 2⅔ sounds a fifth too high. Alone it is wrong, but over the others it melts in and only brightens.'],
    hear: [{ say: 'Build it up', acts: () => ready(['principal8', 'principal4', 'quint2', 'principal2', 'mixture'].flatMap((_, i, a) => [draw(i * 2.4, ...a.slice(0, i + 1)), ...hold(i * 2.4 + 0.05, 2.1, [48, 55, 60, 64])])) }, { say: '2⅔ alone', acts: () => line('quint2') }, { say: 'Full chorus', acts: () => line('principal8', 'principal4', 'quint2', 'principal2', 'mixture') }] },
  { id: 'keyboards', name: 'Keyboards', title: 'Each keyboard is an organ of its own', line: 'Great to lead, Swell to whisper, Pedal to carry the floor.', picture: 'keyboards',
    more: ['The Swell stands in a box with shutters, so it alone can grow louder and softer.', 'A coupler joins one keyboard to another, and the whole organ answers to one hand.'],
    hear: [{ say: 'Great', acts: () => line('principal8', 'principal4', 'principal2') }, { say: 'Swell opening', acts: () => ready([draw(0, 's8', 's4', 'soboe'), { at: 0, do: 'box', open: 0 }, ...hold(0.1, 7, [60, 64, 67, 72], 'swell'), ...Array.from({ length: 24 }, (_, i) => ({ at: 1 + i * 0.2, do: 'box' as const, open: (i + 1) / 24 }))]) }, { say: 'Pedal', acts: () => ready([draw(0, 'p16', 'p8'), ...[36, 43, 41, 36].flatMap((k, i) => hold(0.1 + i * 1.2, i === 3 ? 2.6 : 1.1, [k], 'pedal'))]) }] },
  { id: 'wind', name: 'Wind', title: 'The organ breathes', line: 'Bellows feed the chests, and each key opens a valve under its pipes.', picture: 'wind',
    more: ['Too little wind and great chords sag. A little give makes the organ sound alive, like a singer.', 'Gentle wind is 50 to 60 mm of water. Strong reeds want 90 or more.'],
    hear: [['Steady', 0], ['It gives', 1]].map(([say, give]) => ({ say: String(say), organ: { ...TEACH, give: Number(give), bellows: give ? 2 : 6 }, acts: () => ready([draw(0, 'principal16', 'principal8', 'principal4', 'principal2', 'mixture', 'p16', 'p8', 'preed'), ...hold(0.1, 7, [72]), ...[1, 2.6, 4.2].flatMap(t => [...hold(t, 0.8, [48, 55, 60, 64]), ...hold(t, 0.8, [36], 'pedal')])]) })) },
  { id: 'tuning', name: 'Tuning', title: 'No organ is perfectly in tune', line: 'Twelve keys cannot make every chord pure, so you choose who pays.', picture: 'circle',
    more: ['Old tunings keep the common chords sweet and leave the far ones sour. They suit chant.', 'Equal tuning makes every chord alike, and none quite pure. Tunings between the two serve most churches best.'],
    hear: [['Old, near chord', 'meantone', 48], ['Old, far chord', 'meantone', 49], ['Equal, near chord', 'equal', 48]].map(([say, temper, k]) => ({ say: String(say), organ: { ...TEACH, temper: temper as 'equal' }, acts: () => ready([draw(0, 'principal8', 'principal4'), ...hold(0.1, 4, [0, 7, 12, 16].map(i => Number(k) + i))]) })) },
  { id: 'room', name: 'The church', title: 'Half the sound is the church', line: 'Stone carries a note for seconds. The organ is made for its room.', picture: 'room',
    more: ['Builders place pipes high, on the middle line of the church, with nothing in front.', 'The last work is always done inside, one pipe at a time, by ear.'],
    hear: [{ say: 'At the keys', seat: 'bench', acts: () => ready([draw(0, 'principal8', 'principal4', 'principal2', 'mixture'), ...amen(0.1)]) }, { say: 'At the crossing', seat: 'crossing', acts: () => ready([draw(0, 'principal8', 'principal4', 'principal2', 'mixture'), ...amen(0.1)]) }] },
]
export const BLESSING = 'https://usccb.org/prayer-and-worship/the-mass/general-instruction-of-the-roman-missal/girm-chapter-5'

/** Words that are in the panel and the drawing office. */
export const WORDS: [string, string][] = [
  ['Rank', 'One row of pipes, one for each key.'], ['Stop', 'The knob that lets a rank speak. Some hold several ranks.'], ['Manual', 'A keyboard for the hands.'], ['Pedal', 'The keyboard for the feet.'],
  ['Registration', 'Which stops are drawn for a piece.'], ['Plenum', 'The full chorus of principals, with mixtures.'], ['Mixture', 'Several high ranks on one knob.'], ['Scale', 'How wide a pipe is for its length.'],
  ['Voicing', 'The handwork at the mouth that gives a pipe its speech.'], ['Mouth', 'The opening where a flue pipe sounds.'], ['Chest', 'The box of wind that the pipes stand on.'], ['Pallet', 'The valve under a key’s pipes.'],
  ['Tracker', 'The thin wooden strip from key to valve.'], ['Coupler', 'Joins one keyboard to another.'], ['Case', 'The oak around the pipes, which gathers their sound.'], ['Temperament', 'How the twelve notes share out their errors.'],
]
