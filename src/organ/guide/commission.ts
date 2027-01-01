import type { BayDesign } from '../../model/params'
import { lay, type Plan } from '../../model/plan'
import { checkOrgan, type OrganCheck } from '../check'
import { stop, type Division, type DivisionId, type OrganCase, type OrganDesign, type Place, type StyleId } from '../design'
import { settle } from '../layout'
import { demand, supply } from '../pipes'
import { COMPOUND, type KindId, type Stop } from '../stops'
import type { TemperId } from '../tuning'

/** What somebody who knows their church, and not organs, can say about the organ it needs. */
export interface Wish {
  /** The work it is chiefly for: the people’s song, the choir and the chant, or the great feasts. */
  work: 'people' | 'choir' | 'feasts'
  place: Place
  /** How many it has to carry. */
  souls: number
  voice: 'singing' | 'clear' | 'warm'
  /** What is heard when the church is at its stillest. */
  hush: 'flutes' | 'strings' | 'reed'
  tuning: 'every' | 'chant' | 'equal'
  crown: OrganCase['crown']; gilding: number; carving: number; wings: boolean
  words: string
}

/** Ranks that builders advise for so many seats: the middle of the range in the table of the Associated Pipe Organ Builders of America. */
const ADVICE: [seats: number, low: number, high: number][] = [[100, 3, 10], [150, 5, 13], [200, 11, 16], [250, 14, 20], [300, 18, 24], [350, 22, 29], [400, 26, 35], [450, 30, 42], [500, 34, 50], [600, 39, 57], [700, 46, 64], [800, 50, 71], [900, 57, 78], [1000, 65, 86]]
export const ADVICE_URL = 'https://apoba.com/planning-space-for-pipe-organs/'
export function ranksFor(souls: number) {
  const s = Math.min(1000, Math.max(100, souls)), i = Math.max(1, ADVICE.findIndex(a => a[0] >= s)), [a, b] = [ADVICE[i - 1], ADVICE[i]], t = (s - a[0]) / (b[0] - a[0]), low = a[1] + (b[1] - a[1]) * t, high = a[2] + (b[2] - a[2]) * t
  return { low: Math.round(low), high: Math.round(high), middle: Math.round((low + high) / 2) }
}
/** Seats on the floor of the nave, without the aisles and with a way down the middle: about one to each square metre. */
export const seatsIn = (l: Plan) => Math.round((2 * l.g.a * (l.west - l.corner)) / 1.0 / 10) * 10

const NAMES = { great: 'Great', swell: 'Swell', back: 'Positive', pedal: 'Pedal' } as const
type Item = [to: DivisionId, kind: KindId, feet: number, name: string, more?: Partial<Stop>]
/** Stops in the order in which they are worth having. Each list is cut where the ranks run out. */
function list(w: Wish): Item[] {
  const warm = w.voice === 'warm', clear = w.voice === 'clear', P: KindId = warm ? 'montre' : 'principal', trumpet: KindId = clear ? 'trumpet' : warm ? 'harmonique' : 'trompette', two: DivisionId = clear ? 'back' : 'swell', three: DivisionId = clear ? 'swell' : 'back'
  const hush: Item[] = w.hush === 'flutes' ? [[two, 'chimney', 4, 'Chimney flute'], ['swell', 'salicional', 8, 'Salicional'], ['swell', 'unda', 8, 'Unda maris']] : w.hush === 'strings' ? [['swell', 'salicional', 8, 'Salicional'], ['swell', 'celeste', 8, 'Voix céleste'], [two, 'chimney', 4, 'Chimney flute']] : [['swell', 'oboe', 8, 'Oboe'], [two, 'chimney', 4, 'Chimney flute'], ['swell', 'salicional', 8, 'Salicional']]
  const chorus: Item[] = [['great', 'principal' === P ? P : 'montre', 8, 'Principal'], ['great', P, 4, 'Octave'], ['great', P, 2, 'Fifteenth']], mixture: Item = ['great', 'mixture', 1.333, 'Mixture', { ranks: 4 }], brass: Item = ['great', trumpet, 8, 'Trumpet'], ground: Item = ['pedal', 'bourdon', 16, 'Subbass'], still: Item = ['great', 'gedackt', 8, 'Stopped flute'], second: Item = [two, warm ? 'bourdon' : 'gedackt', 8, 'Stopped flute']
  const first: Item[] = w.work === 'choir' ? [chorus[0], still, chorus[1], ground, second, ...hush, chorus[2], mixture, brass] : w.work === 'feasts' ? [chorus[0], still, chorus[1], ground, chorus[2], brass, mixture, second, ...hush] : [chorus[0], chorus[1], still, chorus[2], ground, mixture, second, ...hush, brass]
  const then: Item[] = [
    [two, P, 4, 'Octave'], ['pedal', P, 8, 'Principal'], [two, P, 8, 'Principal'], ['great', 'quint', 2.667, 'Twelfth'], ['pedal', clear ? 'posaune' : 'bombarde', 16, clear ? 'Posaune' : 'Bombarde'], [two, P, 2, 'Fifteenth'],
    ['great', warm ? 'harmonic' : 'flute', warm ? 8 : 4, warm ? 'Harmonic flute' : 'Open flute'], [two, 'mixture', 1, 'Sharp mixture', { ranks: 3 }], ['pedal', P, 16, 'Principal'], [two, 'nasard', 2.667, 'Nasard'], [two, 'flute', 2, 'Forest flute'], [two, 'tierce', 1.6, 'Tierce'], ['great', P, 16, 'Double principal'],
    [two, clear ? 'dulcian' : trumpet, 8, clear ? 'Dulcian' : 'Cornopean'], ['pedal', P, 4, 'Octave'], ['great', trumpet, 4, 'Clarion'], [three, P, 8, 'Principal'], [three, 'gedackt', 8, 'Stopped flute'], [three, P, 4, 'Octave'], [three, 'cromorne', 8, 'Crumhorn'], [three, P, 2, 'Fifteenth'], ['pedal', trumpet === 'harmonique' ? 'trompette' : trumpet, 8, 'Trumpet'],
    ['great', 'cornet', 8, 'Cornet', { ranks: 5, from: 60 }], ['pedal', 'mixture', 2.667, 'Mixture', { ranks: 4 }], ['swell', 'voxhumana', 8, 'Vox humana'], [three, 'mixture', 1, 'Mixture', { ranks: 4 }], ['great', 'bourdon', 16, 'Bourdon'], ['pedal', 'bourdon', 32, 'Great bass'], ['great', trumpet === 'harmonique' ? 'bombarde' : 'trumpet', 16, 'Double trumpet'], [three, 'spitz', 4, 'Spire flute'], ['swell', 'oboe', 8, 'Oboe'], ['great', 'cymbale', 0.667, 'Cymbale', { ranks: 3 }],
  ]
  return [...first, ...then]
}
const TUNING: Record<Wish['tuning'], TemperId> = { every: 'vallotti', chant: 'meantone', equal: 'equal' }
const STYLE: Record<Wish['voice'], StyleId> = { singing: 'italian', clear: 'north', warm: 'symphonic' }

const LEVEL = { stands: 0, risk: 1, fails: 3 }
/** One organ of at most so many ranks, and how much its builder would object to it. */
function attempt(w: Wish, d: BayDesign, l: Plan, want: number, high: boolean): { o: OrganDesign; sore: number } {
  const all: Division[] = (['great', 'swell', 'back', 'pedal'] as const).map(id => ({ id, name: NAMES[id], from: 36, to: id === 'pedal' ? 65 : 91, stops: [], ...(id === 'swell' ? { boxed: true, ...(high ? {} : { stand: 'behind' as const }) } : {}) })), has = new Set<string>(); let ranks = 0
  for (const [to, kind, feet, name, more] of list(w)) {
    const n = COMPOUND.includes(kind) ? more?.ranks ?? 1 : kind === 'celeste' || kind === 'unda' ? 2 : 1, key = `${to}-${kind}-${Math.round(feet * 1000)}`; if (has.has(key)) continue
    // The smallest organs keep to one keyboard, so that every stop is at hand.
    if (ranks + n > want || (want <= 9 && to !== 'great' && to !== 'pedal') || (w.place === 'nest' && to !== 'great')) continue
    has.add(key); ranks += n; all.find(q => q.id === to)!.stops.push({ ...stop(kind, feet, name, { ...more, ...(w.voice === 'singing' && ['principal', 'quint'].includes(kind) ? { scale: -4 } : {}) }), id: key })
  }
  const divisions = all.filter(q => q.stops.length), on = (id: DivisionId) => divisions.some(q => q.id === id), plain = (s: Stop) => s.kind === 'principal' || s.kind === 'montre'
  const longest = Math.max(8, ...divisions.filter(q => q.id === 'great' || q.id === 'pedal').flatMap(q => q.stops.filter(plain).map(s => s.feet)))
  let o: OrganDesign = {
    style: STYLE[w.voice], named: 'for this church', ...(w.words.trim() ? { words: w.words.trim() } : {}), place: w.place, a: 440, temper: TUNING[w.tuning], wind: w.voice === 'singing' ? 60 : w.voice === 'clear' ? 75 : 90, bellows: 2, bellowsArea: 3, give: w.voice === 'warm' ? 0.1 : 0.2, divisions,
    couplers: ([['great', 'swell'], ['great', 'back'], ['pedal', 'great']] as [DivisionId, DivisionId][]).filter(([a, b]) => on(a) && on(b)).map(([a, adds]) => ({ on: a, adds })),
    case: { towers: w.place === 'west' ? 5 : 3, middle: 'high', front: w.place === 'nest' ? 6 : longest, crown: w.crown, wings: w.wings, gilding: w.gilding, carving: w.carving, back: w.place === 'west' && w.voice === 'clear' && on('back') },
  }
  while (demand(o) > supply(o) * 0.85 && o.bellows < 24) o = { ...o, bellows: o.bellows + 1 }
  o = settle(o, d, l); let c = checkOrgan(o, d, l); const sore = (q: OrganCheck) => q.findings.reduce((t, f) => t + LEVEL[f.status], 0)
  for (let i = 0; i < 6 && sore(c); i++) {
    const tries = c.findings.filter(f => f.status !== 'stands').flatMap(f => f.fixes).filter(f => f.organ.place === w.place).map(f => ({ o: f.organ, c: checkOrgan(f.organ, d, l) })).sort((a, b) => sore(a.c) - sore(b.c))
    if (!tries.length || sore(tries[0].c) >= sore(c)) break
    ({ o, c } = tries[0])
  }
  return { o, sore: sore(c) }
}
/** Makes the organ that answers the wishes, fits it to the church, and puts right whatever its builder would object to. Where a place cannot hold what the people need, it makes the largest that stands well there. */
export function commission(w: Wish, d: BayDesign, l: Plan = lay(d)): OrganDesign {
  let best: ReturnType<typeof attempt> | null = null
  for (let want = Math.max(5, ranksFor(w.souls).middle); want >= 4; want = Math.floor(want * 0.86)) for (const high of want > 24 ? [true, false] : [false, true]) { const t = attempt(w, d, l, want, high); if (!t.sore) return t.o; if (!best || t.sore < best.sore) best = t }
  return best!.o
}

export const places = (l: Plan): { first: Place; why: string } => l.nave >= 4 ? { first: 'west', why: 'Your nave is long enough for it. The sound goes down the whole length to the altar, along the middle of the church.' } : { first: 'nest', why: 'Your nave is short, and a west gallery would take much of it. On the wall the organ is close to everyone.' }
export const wishFor = (l: Plan, souls = seatsIn(l)): Wish => ({ work: 'people', place: places(l).first, souls: Math.min(1000, Math.max(100, souls)), voice: 'singing', hush: 'flutes', tuning: 'every', crown: 'pinnacles', gilding: 0.35, carving: 0.6, wings: true, words: '' })
