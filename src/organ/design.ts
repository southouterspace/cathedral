import { AT_C, BENT, COMPOUND, KINDS, ranksAt, type KindId, type Stop } from './stops'
import { TEMPERS, type Temper, type TemperId } from './tuning'

export type DivisionId = 'great' | 'back' | 'upper' | 'breast' | 'swell' | 'echo' | 'pedal'
export interface Division {
  id: DivisionId; name: string
  /** Lowest and highest key, counted as MIDI does, with 60 for middle C. */
  from: number; to: number
  /** Behind shutters, which the player opens and closes. */
  boxed?: boolean
  /** Wind of its own, where it differs from the rest of the organ. */
  wind?: number
  /** Where its chest stands. Left out, it goes where such a keyboard usually does. */
  stand?: Stand
  stops: Stop[]
}
/** From one keyboard to another: playing `on` sounds `adds` too, `up` semitones higher. */
export interface Coupler { on: DivisionId; adds: DivisionId; up?: number }
/** In the back case, over the desk, behind the front, above that, behind it, or at either side. */
export const STANDS = ['rail', 'breast', 'front', 'above', 'behind', 'sides'] as const
export type Stand = (typeof STANDS)[number]
export type Place = 'west' | 'nest' | 'choir'
export interface OrganCase {
  /** Towers of round or pointed plan, with flats of pipes between them. */
  towers: 3 | 5 | 7
  /** Whether the middle tower is the tallest or the lowest. */
  middle: 'high' | 'low'
  /** Speaking length of the longest pipe in the front, in feet. */
  front: number
  crown: 'pinnacles' | 'pediment' | 'lantern'
  /** Painted shutters, closed in Lent. */
  wings: boolean
  gilding: number
  carving: number
  /** A smaller case at the player’s back, on the rail of the gallery. */
  back: boolean
  /** Depth from the front to the back, in metres. Left out, it is as deep as the chests ask. */
  deep?: number
}
export type StyleId = 'blockwerk' | 'nest' | 'italian' | 'north' | 'french' | 'symphonic'
export interface OrganDesign {
  /** The organ it was begun from. */
  style: StyleId
  place: Place
  /** What it is called in its papers, when it was not begun from an organ on record, and the words of its dedication. */
  named?: string; words?: string
  /** Pitch of a′ in hertz, and how the notes are tempered. */
  a: number; temper: TemperId
  /** A tuning of one's own, which then stands in place of `temper`. */
  own?: Temper
  /** Whether the keys pull the pallets themselves, or a small bellows at each key does it for them. */
  action?: 'tracker' | 'lever'
  /** Wind, as builders measure it: millimetres of water. */
  wind: number
  /** Wedge bellows, and the area of one, in square metres. */
  bellows: number; bellowsArea: number
  /** How much the wind gives when many pipes speak: 0 is steady, 1 breathes deeply. */
  give: number
  divisions: Division[]; couplers: Coupler[]; case: OrganCase
}

export const RANGE = {
  a: [392, 506, 1], wind: [40, 130, 1], bellows: [2, 24, 1], bellowsArea: [1, 6, 0.1], give: [0, 1, 0.05],
  front: [4, 32, 1], gilding: [0, 1, 0.05], carving: [0, 1, 0.05], scale: [-12, 12, 0.5], voice: [0.8, 2.9, 0.05], loud: [-9, 6, 0.5], ranks: [1, 12, 1], every: [5, 24, 1], mouth: [0.16, 0.3, 0.005], deep: [0.8, 6, 0.1],
} as const
export type Measure = keyof typeof RANGE
/** A typed value may go past the sliders, as far as this. */
const HARD: Partial<Record<Measure, [number, number]>> = { a: [340, 560], wind: [20, 400], bellows: [1, 60], bellowsArea: [0.3, 12], front: [2, 64], scale: [-20, 24], voice: [0.4, 3.4], loud: [-24, 12], ranks: [1, 20], every: [3, 60], mouth: [0.1, 0.4], deep: [0.6, 9] }
export const clampOrgan = (k: Measure, v: number) => { const [lo, hi] = HARD[k] ?? [RANGE[k][0], RANGE[k][1]], c = Math.min(hi, Math.max(lo, v)); return RANGE[k][2] === 1 ? Math.round(c) : c }

let n = Date.now() % 1e8
/** A stop of a kind, with its own name if it had one. Ids only need to differ within an organ. */
export const stop = (kind: KindId, feet: number, name: string = KINDS[kind].name, more: Partial<Stop> = {}): Stop => ({ id: `${kind}-${(n++).toString(36)}`, kind, feet, name, ...more })

const C2 = 36, D = (id: DivisionId, name: string, from: number, to: number, stops: Stop[], boxed = false): Division => ({ id, name, from, to, stops, ...(boxed ? { boxed } : {}) })

export interface Style { name: string; year: number; place: string; text: string; source: { text: string; url: string }; build: () => OrganDesign }
/** Organs to start from, each drawn after one that is on record. */
export const STYLES: Record<StyleId, Style> = {
  blockwerk: {
    name: 'The Gothic block organ', year: 1361, place: 'after Halberstadt',
    text: 'Three keyboards for whole blocks of pipes. The first sounds everything, the second the front pipes alone, and the third the deep bass. Nothing can be drawn or put away.',
    source: { text: 'The organ of 1361 as rebuilt in 1495, described by Praetorius: 16 ranks in the bass, 56 at the top, twenty bellows. Its longest pipes are taken here an octave shorter than his 32 feet.', url: 'https://is.muni.cz/el/1421/jaro2011/SHK19/um/Organ_The_classical_and_medieval_organ.pdf' },
    build: () => ({ style: 'blockwerk', place: 'west', a: 505, temper: 'pythagorean', wind: 70, bellows: 20, bellowsArea: 1.2, give: 0.55,
      divisions: [D('great', 'Full block', 47, 69, [stop('blockwerk', 16, 'Block', { ranks: 16 })]), D('back', 'Front pipes', 47, 69, [stop('principal', 16, 'Prinzipal'), stop('principal', 8, 'Prinzipal')]), D('pedal', 'Bass keys', 35, 57, [stop('principal', 16, 'Bass pipes', { loud: 3 }), stop('principal', 8, 'Bass pipes', { loud: 1 })])],
      couplers: [{ on: 'great', adds: 'back' }], case: { towers: 5, middle: 'low', front: 16, crown: 'pinnacles', wings: true, gilding: 0.35, carving: 0.5, back: false } }),
  },
  nest: {
    name: 'The swallow’s nest', year: 1357, place: 'after the first organ of Notre-Dame, Paris',
    text: 'A small organ hung high on the wall of the nave, near the choir that it answers. One keyboard, and pipes no longer than six feet.',
    source: { text: 'Notre-Dame records a swallow’s-nest organ under a high window of the nave in 1357, with some 36 notes and 4 to 6 pipes to each.', url: 'https://www.notredamedeparis.fr/en/understand/music/the-renaissance-organ/' },
    build: () => ({ style: 'nest', place: 'nest', a: 466, temper: 'pythagorean', wind: 60, bellows: 2, bellowsArea: 1.4, give: 0.5,
      divisions: [D('great', 'Keyboard', 41, 76, [stop('blockwerk', 6, 'Block', { ranks: 4, scale: -1 })])], couplers: [],
      case: { towers: 3, middle: 'high', front: 6, crown: 'pinnacles', wings: true, gilding: 0.5, carving: 0.7, back: false } }),
  },
  italian: {
    name: 'The Italian ripieno', year: 1475, place: 'after San Petronio, Bologna',
    text: 'The block taken apart. Each rank of the chorus has its own stop, up to the twenty-ninth, and one or two flutes stand beside them. One keyboard, low wind, and a mild and singing tone.',
    source: { text: 'Lorenzo da Prato, 1471–75, still played: 24-foot front of 51 tin pipes in five divisions, 47 mm of wind, a′ = 466, meantone. The keyboard here starts at C, so its longest pipe is shorter.', url: 'https://www.brilliantclassics.com/media/1622049/95804-digital-booklet-veggio-rodio-bertoldo-complete-organ-music.pdf' },
    build: () => ({ style: 'italian', place: 'choir', a: 466, temper: 'meantone', wind: 47, bellows: 4, bellowsArea: 3, give: 0.3,
      divisions: [D('great', 'Tastiera', C2, 81, [stop('principal', 16, 'Principale contrabasso', { scale: -5 }), stop('principal', 8, 'Principale', { scale: -5 }), stop('principal', 4, 'Ottava', { scale: -6 }), stop('quint', 2.667, 'Duodecima', { scale: -6 }), stop('principal', 2, 'Quintadecima', { scale: -6 }), stop('quint', 1.333, 'Decimanona', { scale: -6, every: 12 }), stop('principal', 1, 'Vigesimaseconda', { scale: -6 }), stop('mixture', 0.667, 'Vigesimasesta e nona', { ranks: 2, every: 12, loud: 1 }), stop('flute', 4, 'Flauto in ottava'), stop('nasard', 2.667, 'Flauto in duodecima')]),
        D('pedal', 'Pedali', C2, 57, [])],
      couplers: [{ on: 'pedal', adds: 'great' }], case: { towers: 5, middle: 'high', front: 16, crown: 'pediment', wings: true, gilding: 0.6, carving: 0.6, back: false } }),
  },
  north: {
    name: 'The Hanseatic organ', year: 1693, place: 'after St Jacobi, Hamburg',
    text: 'Several organs in one, each with its own case and its own chorus. One stands behind the player’s back, close to the people. The pedal towers carry the bass on their own.',
    source: { text: 'Arp Schnitger, 1689–93: 60 stops on four manuals and pedal, some 4,000 pipes, 15 of the stops reeds. The list of 1721 is followed here for three manuals and pedal.', url: 'https://en.wikipedia.org/wiki/Schnitger_organ_(Hamburg)' },
    build: () => ({ style: 'north', place: 'west', a: 495, temper: 'werckmeister', wind: 80, bellows: 6, bellowsArea: 4.2, give: 0.25,
      divisions: [
        D('back', 'Rückpositiv', C2, 84, [stop('principal', 8), stop('gedackt', 8), stop('quintadena', 8), stop('principal', 4, 'Octava'), stop('flute', 4, 'Blockflöte', { loud: 1 }), stop('nasard', 2.667, 'Nasat'), stop('principal', 2, 'Octava'), stop('quint', 1.333, 'Sifflöt'), stop('sesquialtera', 2.667, 'Sesquialtera', { ranks: 2 }), stop('mixture', 1.333, 'Scharff', { ranks: 6 }), stop('dulcian', 16), stop('regal', 8, 'Bärpfeife')]),
        D('great', 'Werck', C2, 84, [stop('principal', 16), stop('quintadena', 16), stop('principal', 8, 'Octava'), stop('spitz', 8), stop('gedackt', 8), stop('principal', 4, 'Octava'), stop('chimney', 4, 'Rohrflöte'), stop('flute', 2, 'Flachflöte'), stop('principal', 2, 'Superoctav'), stop('mixture', 2.667, 'Rauschpfeife', { ranks: 3 }), stop('mixture', 2, 'Mixtur', { ranks: 7 }), stop('trumpet', 16, 'Trommet')]),
        D('upper', 'Oberpositiv', C2, 84, [stop('principal', 8), stop('chimney', 8, 'Rohrflöte'), stop('flute', 8, 'Hollflöte'), stop('spitz', 4), stop('principal', 4, 'Octava'), stop('nasard', 2.667, 'Nasat'), stop('principal', 2, 'Octava'), stop('flute', 2, 'Gemshorn'), stop('mixture', 1.333, 'Scharff', { ranks: 5 }), stop('cymbale', 0.667, 'Cimbel', { ranks: 3 }), stop('trumpet', 8, 'Trommet'), stop('voxhumana', 8), stop('trumpet', 4, 'Trommet')]),
        D('pedal', 'Pedal', C2, 62, [stop('principal', 32), stop('principal', 16, 'Octava'), stop('bourdon', 16, 'Subbass'), stop('principal', 8, 'Octava'), stop('principal', 4, 'Octava'), stop('flute', 2, 'Nachthorn'), stop('mixture', 2.667, 'Mixtur', { ranks: 7 }), stop('posaune', 32), stop('posaune', 16), stop('dulcian', 16), stop('trumpet', 8, 'Trommet'), stop('trumpet', 4, 'Trommet'), stop('krummhorn', 4, 'Cornet')]),
      ],
      couplers: [{ on: 'great', adds: 'back' }], case: { towers: 5, middle: 'high', front: 32, crown: 'pediment', wings: false, gilding: 0.7, carving: 0.9, back: true } }),
  },
  french: {
    name: 'The French classical organ', year: 1790, place: 'after Poitiers',
    text: 'Made for the Mass and its fixed colours: plein jeu of principals, grand jeu of reeds and cornets, a tierce or cromorne singing in the tenor.',
    source: { text: 'François-Henri Clicquot, 1790. Grand-Orgue and Positif follow his list. The Pédale list we found was incomplete, so that division is filled out from custom.', url: 'https://organstoplib.byu.edu/ClicquotPoitiers/CliPoiCombinations.html' },
    build: () => ({ style: 'french', place: 'west', a: 396, temper: 'meantone', wind: 105, bellows: 6, bellowsArea: 4.5, give: 0.35,
      divisions: [
        D('back', 'Positif de dos', C2, 86, [stop('montre', 8), stop('bourdon', 8), stop('montre', 4, 'Prestant'), stop('nasard', 2.667, 'Nazard'), stop('montre', 2, 'Doublette'), stop('tierce', 1.6), stop('mixture', 1, 'Plein jeu', { ranks: 7 }), stop('trompette', 8), stop('cromorne', 8), stop('trompette', 4, 'Clairon')]),
        D('great', 'Grand-Orgue', C2, 86, [stop('montre', 16), stop('bourdon', 16), stop('montre', 8), stop('bourdon', 8), stop('montre', 4, 'Prestant'), stop('tierce', 3.2, 'Grande tierce'), stop('nasard', 2.667, 'Nazard'), stop('montre', 2, 'Doublette'), stop('flute', 2, 'Quarte de nazard'), stop('tierce', 1.6), stop('cornet', 8, 'Grand cornet', { ranks: 5, from: 60 }), stop('mixture', 1.333, 'Fourniture', { ranks: 5 }), stop('cymbale', 0.667, 'Cymbale', { ranks: 4 }), stop('trompette', 8, '1ère Trompette'), stop('trompette', 8, '2e Trompette', { loud: -1 }), stop('voxhumana', 8, 'Voix humaine'), stop('trompette', 4, 'Clairon')]),
        D('echo', 'Récit', 55, 86, [stop('cornet', 8, 'Cornet', { ranks: 5, from: 60 }), stop('bourdon', 8, 'Flûte'), stop('trompette', 8), stop('oboe', 8, 'Hautbois')]),
        D('pedal', 'Pédale', C2, 62, [stop('bourdon', 16, 'Flûte', { loud: 3 }), stop('flute', 8, 'Flûte', { loud: 2 }), stop('flute', 4, 'Flûte'), stop('bombarde', 16), stop('trompette', 8), stop('trompette', 4, 'Clairon')]),
      ],
      couplers: [{ on: 'great', adds: 'back' }], case: { towers: 5, middle: 'high', front: 16, crown: 'lantern', wings: false, gilding: 0.25, carving: 1, back: true } }),
  },
  symphonic: {
    name: 'The symphonic organ', year: 1890, place: 'after Saint-Ouen, Rouen',
    text: 'One great swelling sound, from strings behind closed shutters to a wall of reeds. Foundations at eight feet come first, and the wind rises towards the treble.',
    source: { text: 'Aristide Cavaillé-Coll, 1890: 64 stops, 56 notes and a pedal of 30. His list is followed here for three manuals and pedal.', url: 'https://mypipeorganhobby.blogspot.com/2010_07_08_archive.html' },
    build: () => ({ style: 'symphonic', place: 'west', a: 440, temper: 'equal', wind: 100, bellows: 8, bellowsArea: 5, give: 0.05, action: 'lever',
      divisions: [
        D('great', 'Grand-Orgue', C2, 91, [stop('montre', 16), stop('bourdon', 16), stop('montre', 8), stop('montre', 8, 'Diapason', { scale: 2, voice: 1.4 }), stop('bourdon', 8), stop('harmonic', 8), stop('salicional', 8), stop('montre', 4, 'Prestant'), stop('montre', 2, 'Doublette'), stop('mixture', 2.667, 'Fourniture', { ranks: 5 }), stop('cornet', 16, 'Cornet', { ranks: 5, from: 48 }), stop('bombarde', 16), stop('harmonique', 8, 'Trompette en chamade'), stop('harmonique', 4, 'Clairon en chamade')]),
        D('back', 'Positif', C2, 91, [stop('montre', 8), stop('bourdon', 8), stop('gambe', 8), stop('unda', 8), stop('salicional', 4, 'Dulciane'), stop('chimney', 4, 'Flûte douce'), stop('montre', 2, 'Doublette'), stop('mixture', 1.333, 'Plein jeu', { ranks: 5 }), stop('trompette', 8), stop('cromorne', 8), stop('trompette', 4, 'Clairon')]),
        D('swell', 'Récit expressif', C2, 91, [stop('quintadena', 16, 'Quintaton'), stop('montre', 8, 'Diapason'), stop('bourdon', 8, 'Cor de nuit'), stop('harmonic', 8, 'Flûte traversière'), stop('gambe', 8), stop('celeste', 8), stop('harmonic', 4, 'Flûte octaviante'), stop('nasard', 2.667, 'Quinte'), stop('harmonic', 2, 'Octavin'), stop('cornet', 8, 'Cornet', { ranks: 5, from: 48 }), stop('harmonique', 16, 'Tuba magna'), stop('harmonique', 8), stop('clarinette', 8), stop('oboe', 8), stop('voxhumana', 8, 'Voix humaine'), stop('harmonique', 4, 'Clairon harmonique')], true),
        D('pedal', 'Pédale', C2, 65, [stop('bourdon', 32, 'Soubasse'), stop('montre', 16, 'Contre-basse'), stop('bourdon', 16, 'Soubasse'), stop('montre', 8, 'Basse'), stop('gambe', 8, 'Violoncelle'), stop('bourdon', 8), stop('montre', 4, 'Flûte'), stop('bombarde', 32, 'Contre-bombarde'), stop('bombarde', 16), stop('trompette', 8), stop('trompette', 4, 'Clairon')]),
      ],
      couplers: [{ on: 'great', adds: 'back' }, { on: 'great', adds: 'swell' }, { on: 'back', adds: 'swell' }, { on: 'pedal', adds: 'great' }],
      case: { towers: 5, middle: 'low', front: 16, crown: 'pinnacles', wings: false, gilding: 0.15, carving: 0.8, back: false } }),
  },
}
export const ORGAN_DEFAULT = (): OrganDesign => STYLES.blockwerk.build()

const near = <T,>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or)
const num = (k: Measure, v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? clampOrgan(k, v) : or)
const DIVISIONS: DivisionId[] = ['great', 'back', 'upper', 'breast', 'swell', 'echo', 'pedal']
/** A saved organ may be old, or written by hand. Whatever is wrong in it is put right or left out. */
export function mendOrgan(x: unknown): OrganDesign | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Partial<OrganDesign>, style = near(o.style, Object.keys(STYLES) as StyleId[], 'blockwerk'), base = STYLES[style].build(), c = (o.case ?? {}) as Partial<OrganCase>
  if (!Array.isArray(o.divisions)) return base
  const seen = new Set<string>(), ids = new Set<string>(), divisions: Division[] = []
  for (const d of o.divisions as Partial<Division>[]) {
    if (!d || !DIVISIONS.includes(d.id!) || seen.has(d.id!)) continue
    seen.add(d.id!); const from = Math.round(Math.min(72, Math.max(24, Number(d.from) || C2))), to = Math.round(Math.min(103, Math.max(from + 5, Number(d.to) || 84)))
    const stops = (Array.isArray(d.stops) ? d.stops : []).filter(s => s && s.kind in KINDS && Number.isFinite(s.feet) && s.feet > 0.2 && s.feet <= 64).slice(0, 40).map(s => {
      let id = String(s.id ?? s.kind).replace(/[^\w+-]/g, '') || s.kind; while (ids.has(id)) id += '+'; ids.add(id)
      const out: Stop = { id, kind: s.kind, name: String(s.name ?? KINDS[s.kind].name).slice(0, 40), feet: s.feet }
      for (const m of ['scale', 'voice', 'loud', 'ranks', 'every', 'mouth'] as const) if (typeof s[m] === 'number' && Number.isFinite(s[m])) out[m] = clampOrgan(m, s[m]!)
      for (const m of ['from', 'to'] as const) if (typeof s[m] === 'number' && Number.isFinite(s[m])) out[m] = Math.round(s[m]!)
      if (s.tin === null || (typeof s.tin === 'number' && s.tin >= 0 && s.tin <= 1)) out.tin = s.tin
      if (s.curve && typeof s.curve === 'object') { const c: Stop['curve'] = {}; for (const m of BENT) { const v = s.curve[m]; if (Array.isArray(v) && v.length === AT_C.length && v.every(x => typeof x === 'number' && Math.abs(x) <= 40)) c[m] = [...v] } if (Object.keys(c).length) out.curve = c }
      if (Array.isArray(s.breaks) && COMPOUND.includes(s.kind)) { const b = s.breaks.filter(q => q && Number.isFinite(q.key) && Array.isArray(q.feet)).slice(0, 40).map(q => ({ key: Math.round(q.key), feet: q.feet.filter(f => typeof f === 'number' && f > 0.05 && f <= 64).slice(0, 24) })).filter(q => q.feet.length).sort((x, y) => x.key - y.key); if (b.length) out.breaks = b }
      return out
    })
    divisions.push({ id: d.id!, name: String(d.name ?? d.id).slice(0, 40), from, to, stops, ...(d.boxed ? { boxed: true } : {}), ...(typeof d.wind === 'number' && Number.isFinite(d.wind) ? { wind: clampOrgan('wind', d.wind) } : {}), ...(STANDS.includes(d.stand!) ? { stand: d.stand } : {}) })
  }
  if (!divisions.length) return base
  const has = (id: unknown) => divisions.some(d => d.id === id), t = o.own, mine = t && Array.isArray(t.cents) && t.cents.length === 12 && t.cents.every(v => typeof v === 'number' && Number.isFinite(v)) ? { own: { name: String(t.name ?? 'My own').slice(0, 60), since: 0, about: String(t.about ?? '').slice(0, 200), cents: [...t.cents] } } : {}
  return {
    style, place: near(o.place, ['west', 'nest', 'choir'] as const, base.place), a: num('a', o.a, base.a), temper: near(o.temper, Object.keys(TEMPERS) as TemperId[], base.temper), wind: num('wind', o.wind, base.wind),
    ...(typeof o.named === 'string' && o.named.trim() ? { named: o.named.slice(0, 80) } : {}), ...(typeof o.words === 'string' && o.words.trim() ? { words: o.words.slice(0, 160) } : {}),
    bellows: num('bellows', o.bellows, base.bellows), bellowsArea: num('bellowsArea', o.bellowsArea, base.bellowsArea), give: num('give', o.give, base.give), ...mine, ...(o.action === 'lever' ? { action: 'lever' as const } : {}), divisions,
    couplers: (Array.isArray(o.couplers) ? o.couplers : []).filter(q => q && has(q.on) && has(q.adds) && q.on !== q.adds).map(q => ({ on: q.on, adds: q.adds, ...(q.up ? { up: Math.max(-12, Math.min(12, Math.round(q.up))) } : {}) })),
    case: { towers: near(c.towers, [3, 5, 7] as const, base.case.towers), middle: near(c.middle, ['high', 'low'] as const, base.case.middle), front: num('front', c.front, base.case.front), crown: near(c.crown, ['pinnacles', 'pediment', 'lantern'] as const, base.case.crown), wings: typeof c.wings === 'boolean' ? c.wings : base.case.wings, gilding: num('gilding', c.gilding, base.case.gilding), carving: num('carving', c.carving, base.case.carving), back: typeof c.back === 'boolean' ? c.back : base.case.back, ...(typeof c.deep === 'number' && Number.isFinite(c.deep) ? { deep: clampOrgan('deep', c.deep) } : {}) },
  }
}

/** Every pipe that a key wakes in a stop, or none where the stop does not reach. */
export const pipesOf = (d: Division, s: Stop, key: number) => (key < Math.max(d.from, s.from ?? 0) || key > Math.min(d.to, s.to ?? 127) ? [] : ranksAt(s, key - C2))
export const LOW = C2
export const windOf = (o: OrganDesign, d: Division) => d.wind ?? o.wind
/** How an organ is called, after the word “organ”. */
export const calledOf = (o: OrganDesign) => o.named ?? STYLES[o.style].place
export const temperOf = (o: OrganDesign): Temper => o.own ?? TEMPERS[o.temper]
