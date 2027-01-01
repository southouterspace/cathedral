/** The recorded pipes that a rank can be played with. Each is one family of real pipes, over as many octaves as were recorded. */
export const TONES = ['principal', 'montre', 'gedackt', 'bourdon', 'quintadena', 'spitz', 'flute', 'harmonic', 'gambe', 'salicional', 'trumpet', 'trompette', 'harmonique', 'krummhorn', 'cromorne', 'regal', 'oboe', 'voxhumana', 'clarinette'] as const
export type Tone = (typeof TONES)[number]
export type Family = 'principal' | 'flute' | 'string' | 'reed' | 'mixture'
/** How the body of the pipe stands to its note: open, stopped, half open through a chimney, tapered, or overblown at double length. Reeds are named by their resonators. */
export type Body = 'open' | 'stopped' | 'chimney' | 'taper' | 'harmonic' | 'full' | 'half' | 'short'

export interface Kind {
  name: string; family: Family; body: Body; tone: Tone
  /** Width against the Normalmensur, in half tones: one more makes a pipe as wide as its lower neighbour. */
  scale: number
  /** Width of the mouth as a share of the way round the pipe. */
  mouth: number
  /** Ising's number, which tells how a flue pipe speaks: 1 a smooth flute, 2 quickest, near 3 about to overblow. */
  voice: number
  /** How loud beside a principal of the same pitch, in decibels. */
  loud: number
  /** Share of tin in the metal. 0 is lead, and null is wood. */
  tin: number | null
  /** Second rank, tuned off by this many cents, that beats against the first. */
  beat?: number
  /** Year from which such a stop is found. */
  since: number
  feet: number[]
  about: string
}

const k = (name: string, family: Family, body: Body, tone: Tone, scale: number, mouth: number, voice: number, loud: number, tin: number | null, since: number, feet: number[], about: string, more: Partial<Kind> = {}): Kind => ({ name, family, body, tone, scale, mouth, voice, loud, tin, since, feet, about, ...more })

export const KINDS = {
  principal: k('Principal', 'principal', 'open', 'principal', -2, 0.25, 1.7, 0, 0.75, 1200, [32, 16, 8, 4, 2, 1], 'The voice of the organ itself: open metal pipes of middling width, singing and firm. The front is made of them.'),
  montre: k('Montre', 'principal', 'open', 'montre', 0, 0.25, 1.55, 1, 0.9, 1500, [32, 16, 8, 4, 2], 'The French principal, of polished tin and a little wider: round, and warmer than the northern one.'),
  quint: k('Quint', 'principal', 'open', 'principal', -4, 0.25, 1.7, -4, 0.6, 1300, [10.667, 5.333, 2.667, 1.333], 'A principal a fifth above the octave. Alone it is a wrong note. Drawn over the octaves it melts into them and brightens the whole.'),
  flute: k('Open flute', 'flute', 'open', 'flute', 7, 0.22, 1.15, -4, 0.3, 1400, [8, 4, 2, 1], 'Very wide open pipes, with almost nothing but the note itself.'),
  gedackt: k('Gedackt', 'flute', 'stopped', 'gedackt', 4, 0.25, 1.35, -5, 0.3, 1450, [32, 16, 8, 4], 'A stopped pipe. The stopper sends the sound back down, so it speaks an octave below its length. Quiet and dark, with a quint in it.'),
  bourdon: k('Bourdon', 'flute', 'stopped', 'bourdon', 4, 0.25, 1.3, -5, null, 1500, [32, 16, 8], 'A stopped pipe of oak: broad, soft, and deep.'),
  chimney: k('Chimney flute', 'flute', 'chimney', 'gedackt', 6, 0.25, 1.45, -4.5, 0.4, 1500, [8, 4], 'Stopped, with a little pipe let through the stopper, which adds a clear third harmonic.'),
  quintadena: k('Quintadena', 'flute', 'stopped', 'quintadena', -6, 0.25, 2.3, -7, 0.5, 1500, [16, 8], 'A narrow stopped pipe, in which the fifth above is nearly as loud as the note.'),
  spitz: k('Spitzflöte', 'flute', 'taper', 'spitz', 2, 0.22, 1.5, -4, 0.4, 1500, [8, 4, 2], 'Pipes that taper towards the top: between a flute and a principal, with a horn-like clearness.'),
  nasard: k('Nasard', 'flute', 'open', 'flute', 5, 0.25, 1.2, -5, 0.3, 1500, [5.333, 2.667, 1.333], 'A wide flute at the fifth, that colours the stops below it like a clarinet.'),
  tierce: k('Tierce', 'flute', 'open', 'flute', 5, 0.25, 1.2, -5, 0.3, 1550, [3.2, 1.6], 'A wide flute at the pure third, two octaves up. With the nasard it makes the tierce en taille of the French.'),
  harmonic: k('Flûte harmonique', 'flute', 'harmonic', 'harmonic', 3, 0.25, 1.6, -1, 0.7, 1830, [8, 4, 2], 'Double length, with a small hole halfway, so that it speaks its octave: strong in the treble, and like an orchestral flute.'),
  gambe: k('Viole de gambe', 'string', 'open', 'gambe', -10, 0.25, 2.6, -5, 0.9, 1700, [16, 8, 4], 'Very narrow, and slow to speak: a bowed string.'),
  salicional: k('Salicional', 'string', 'open', 'salicional', -7, 0.22, 2.1, -7, 0.7, 1550, [16, 8, 4], 'Narrow and quiet, between a principal and a string.'),
  celeste: k('Voix céleste', 'string', 'open', 'gambe', -10, 0.25, 2.5, -6, 0.9, 1840, [8], 'Two narrow ranks, one tuned a shade sharp, so that they beat slowly against each other.', { beat: 6 }),
  unda: k('Unda maris', 'string', 'open', 'salicional', -5, 0.22, 1.7, -8, 0.7, 1750, [8], 'A gentler pair, one rank a shade flat: “wave of the sea”.', { beat: -5 }),
  trumpet: k('Trumpet', 'reed', 'full', 'trumpet', 0, 0, 0, 3, 0.4, 1450, [16, 8, 4], 'A brass tongue beating in a tube, under a cone of full length. Brassy in the bass and firm in the middle.'),
  trompette: k('Trompette', 'reed', 'full', 'trompette', 0, 0, 0, 5, 0.8, 1600, [16, 8, 4], 'The French trumpet: open shallots, thin tongues, and fire, most of all in the bass.'),
  harmonique: k('Trompette harmonique', 'reed', 'full', 'harmonique', 2, 0, 0, 7, 0.9, 1840, [16, 8, 4], 'Cones of double length in the treble and higher wind, so that the top is as strong as the bass.'),
  posaune: k('Posaune', 'reed', 'full', 'trumpet', 3, 0, 0, 4, null, 1550, [32, 16], 'The great reed of the pedal, with resonators as long as the open pipe.'),
  bombarde: k('Bombarde', 'reed', 'full', 'trompette', 3, 0, 0, 6, null, 1700, [32, 16], 'The French one, of oak or tin, that makes the floor tremble under a grand jeu.'),
  dulcian: k('Dulcian', 'reed', 'half', 'krummhorn', 2, 0, 0, -1, 0.4, 1550, [16, 8], 'Narrow straight resonators of half length: grave, buzzing and even.'),
  krummhorn: k('Krummhorn', 'reed', 'half', 'krummhorn', 0, 0, 0, -1, 0.4, 1500, [8, 4], 'A narrow cylinder of half length, hollow and reedy.'),
  cromorne: k('Cromorne', 'reed', 'half', 'cromorne', 0, 0, 0, 1, 0.8, 1600, [8], 'The French crumhorn, bolder than its German cousin, and made to sing in the tenor.'),
  regal: k('Regal', 'reed', 'short', 'regal', 0, 0, 0, -3, 0.4, 1450, [8, 4], 'Resonators a few inches long: all rattle and overtones.'),
  oboe: k('Basson-Hautbois', 'reed', 'full', 'oboe', -4, 0, 0, -2, 0.8, 1730, [16, 8], 'Slender double cones: thin, plaintive, and the heart of a French swell.'),
  voxhumana: k('Vox humana', 'reed', 'short', 'voxhumana', 0, 0, 0, -6, 0.8, 1550, [8], 'Short wide cylinders. With a trembling wind it is a choir heard far away.'),
  clarinette: k('Clarinette', 'reed', 'half', 'clarinette', 0, 0, 0, -2, 0.9, 1840, [8], 'A cylinder with a free and round tone, for solos.'),
  // Several pipes to each key.
  mixture: k('Mixture', 'mixture', 'open', 'principal', -5, 0.25, 1.8, -5, 0.6, 1350, [2.667, 2, 1.333, 1], 'Several high ranks of octaves and fifths on one slide. Going up the keys, the smallest pipes give way to larger ones: the ranks break back.'),
  cymbale: k('Cymbale', 'mixture', 'open', 'principal', -7, 0.25, 1.9, -7, 0.6, 1400, [1, 0.667, 0.5], 'The sharpest mixture, that breaks back oftenest and glitters over the whole compass.'),
  blockwerk: k('Blockwerk', 'mixture', 'open', 'principal', -2, 0.25, 1.7, 0, 0.3, 1100, [32, 16, 8], 'The whole organ of the Middle Ages, on every key at once. No stop can be drawn: the ranks grow in number up the keyboard.'),
  sesquialtera: k('Sesquialtera', 'mixture', 'open', 'principal', 0, 0.25, 1.6, -3, 0.4, 1550, [2.667], 'A fifth and a third together, for singing a melody out.'),
  cornet: k('Cornet', 'mixture', 'open', 'flute', 7, 0.25, 1.25, -2, 0.3, 1580, [8], 'Five wide flutes on one key, from middle C up, raised on a block of their own: unison, octave, twelfth, fifteenth and seventeenth.'),
} satisfies Record<string, Kind>
export type KindId = keyof typeof KINDS
export const kindOf = (id: KindId): Kind => KINDS[id]
export const COMPOUND: KindId[] = ['mixture', 'cymbale', 'blockwerk', 'sesquialtera', 'cornet']

export interface Stop {
  id: string; kind: KindId; name: string; feet: number
  /** Departures from the kind's own habit. `loud` is the voicer's hand, in decibels. */
  scale?: number; voice?: number; loud?: number
  /** Ranks on one key, for those with several. */
  ranks?: number
  /** Semitones from one break to the next. */
  every?: number
  /** Lowest key, when the stop does not go down to the end of the keyboard. */
  from?: number
  /** Highest key, when the stop ends before the keyboard does. */
  to?: number
  /** Width of the mouth as a share of the way round, and the metal, where they differ from the kind's habit. */
  mouth?: number; tin?: number | null
  /** How each measure departs from the stop's own level at every C, from the lowest up. Between them it runs straight. */
  curve?: Partial<Record<Bent, number[]>>
  /** The ranks written out, from each key where they change. It stands in place of `ranks` and `every`. */
  breaks?: Break[]
}
export const BENT = ['scale', 'mouth', 'voice', 'loud'] as const
export type Bent = (typeof BENT)[number]
/** The keys at which a builder writes down his scales. */
export const AT_C = [36, 48, 60, 72, 84, 96]
export interface Break { key: number; feet: number[] }
/** What a curve adds at a key. */
export function bend(c: number[] | undefined, key: number) {
  if (!c?.length) return 0
  const x = Math.min(c.length - 1, Math.max(0, (key - AT_C[0]) / 12)), i = Math.min(c.length - 2, Math.floor(x)); return i < 0 ? c[0] : c[i] + (c[i + 1] - c[i]) * (x - i)
}

/** One pipe's place in a stop: its length name in feet, and how many stand together there. */
export interface Rank { feet: number; count: number }
/** Octaves and fifths, from the longest to the shortest. */
const LADDER = Array.from({ length: 19 }, (_, i) => (i % 2 ? 32 / 1.5 / 2 ** ((i - 1) / 2) : 32 / 2 ** (i / 2)))
/** No builder makes a pipe much shorter than this, sounding length in feet. */
export const SMALLEST = 0.115

/** Which pipes answer a key, `up` semitones above the lowest C. */
export function ranksAt(s: Stop, up: number): Rank[] {
  if (s.breaks?.length) {
    const row = s.breaks.reduce((b, q) => (q.key <= up + AT_C[0] && q.key >= b.key ? q : b), s.breaks[0]), many = new Map<number, number>(); for (const f of row.feet) many.set(f, (many.get(f) ?? 0) + 1)
    return [...many].map(([feet, count]) => ({ feet, count }))
  }
  const n = s.ranks ?? 1
  if (s.kind === 'cornet') return [8, 4, 8 / 3, 2, 1.6].slice(0, n).map(f => ({ feet: (f * s.feet) / 8, count: 1 }))
  if (s.kind === 'sesquialtera') return [s.feet, (s.feet * 3) / 5, s.feet / 2].slice(0, n).map(feet => ({ feet, count: 1 }))
  if (s.kind === 'blockwerk') {
    // Halberstadt had 16 ranks in the bass and 56 at the top: the added ones doubled those already there.
    const steps = LADDER.filter(f => f <= s.feet * 1.01 && f >= s.feet / 16.1 && f !== (s.feet * 2) / 3), grown = Math.round(n * (1 + 2.5 * Math.min(1, up / 34) ** 1.2)), fit = steps.filter(f => f / 2 ** (up / 12) > SMALLEST)
    const out = fit.map(feet => ({ feet, count: 1 })); let left = grown - out.length
    if (left < 0) return out.slice(0, Math.max(1, grown))
    // Mostly the high octaves and fifths are doubled, and the deepest least.
    const share = fit.map((_, i) => 1 + (i / Math.max(1, fit.length - 1)) * 2), sum = share.reduce((a, b) => a + b, 0)
    out.forEach((r, i) => { const more = Math.round((share[i] / sum) * (grown - fit.length)); r.count += Math.min(left, more); left -= Math.min(left, more) })
    if (left && out.length) out[out.length - 1].count += left
    return out
  }
  if (s.kind === 'mixture' || s.kind === 'cymbale') {
    const start = LADDER.reduce((b, f, i) => (Math.abs(f - s.feet) < Math.abs(LADDER[b] - s.feet) ? i : b), 0), every = s.every ?? (s.kind === 'cymbale' ? 6 : 12)
    let back = Math.floor(up / Math.max(1, every)); const at = (i: number) => LADDER[Math.max(0, i)]
    while (at(start - back + n - 1) / 2 ** (up / 12) < SMALLEST && start - back > 0) back++
    const low = Math.max(4, start - back) // nothing longer than 8 feet joins a mixture
    return Array.from({ length: n }, (_, i) => ({ feet: LADDER[Math.min(LADDER.length - 1, low + i)], count: 1 }))
  }
  return [{ feet: s.feet, count: 1 }]
}

/** Feet as an organ builder writes them. */
export function feetName(f: number) {
  const whole = Math.floor(f + 0.01), r = f - whole, near = ([[1 / 3, '⅓'], [2 / 3, '⅔'], [0.2, '⅕'], [0.6, '⅗'], [0.5, '½'], [0.25, '¼'], [1 / 6, '⅙'], [1 / 8, '⅛']] as const).find(([v]) => Math.abs(r - v) < 0.012)
  return `${whole || !near ? whole : ''}${near ? near[1] : ''}′`
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']
/** Ranks in Roman figures, with the fewest and the most where they vary. */
export const ranksName = (s: Stop) => { const n = s.breaks?.length ? s.breaks.map(b => b.feet.length) : [s.ranks ?? 1], a = Math.min(...n), b = Math.max(...n), r = (v: number) => ROMAN[v] ?? String(v); return a === b ? r(a) : `${r(a)}–${r(b)}` }
export const stopName = (s: Stop) => `${s.name} ${COMPOUND.includes(s.kind) ? ranksName(s) : feetName(s.feet)}`
