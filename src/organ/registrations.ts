import type { Division, DivisionId, OrganDesign } from './design'
import { KINDS, type Stop } from './stops'

/** Mixtures of stops that players have long had names for. */
export type Blend = 'plenum' | 'principals' | 'foundations' | 'flutes' | 'strings' | 'reeds' | 'grandjeu' | 'cornet' | 'cromorne' | 'soft' | 'tutti' | 'none'
export const BLENDS: Record<Exclude<Blend, 'none'>, { name: string; about: string }> = {
  plenum: { name: 'Plenum', about: 'Principals from the deepest to the highest, with their mixtures. The full chorus of any age.' },
  principals: { name: 'Principals', about: 'The eight-foot principal and its octave: plain singing tone.' },
  foundations: { name: 'Foundations', about: 'Every flue stop at sixteen, eight and four feet: the ground of the symphonic organ.' },
  flutes: { name: 'Flutes', about: 'Stopped and open flutes at eight and four feet.' },
  strings: { name: 'Strings', about: 'The narrow stops, and the céleste if there is one.' },
  cornet: { name: 'Cornet', about: 'Wide flutes at the unison, octave, twelfth, fifteenth and seventeenth, for a tune in the right hand.' },
  cromorne: { name: 'Crumhorn', about: 'The hollow reed, with a four-foot under it to hold it steady.' },
  reeds: { name: 'Reeds', about: 'Trumpets of every length, over the foundations.' },
  grandjeu: { name: 'Grand jeu', about: 'Trumpets, clairon and cornet over the prestant: the blaze of the French classical organ. No mixtures, and few principals.' },
  soft: { name: 'Softest', about: 'The quietest eight-foot stop alone.' },
  tutti: { name: 'Everything', about: 'All but the trembling and solo stops.' },
}
const is = (s: Stop, ...feet: number[]) => feet.some(f => Math.abs(s.feet - f) < 0.02), fam = (s: Stop) => KINDS[s.kind].family
const brass = (s: Stop) => ['trumpet', 'trompette', 'harmonique', 'posaune', 'bombarde'].includes(s.kind)

/** Which stops of one keyboard make a blend. An organ without them answers with the nearest it has. */
export function blend(d: Division, b: Blend): string[] {
  const pedal = d.id === 'pedal', all = d.stops.filter(s => s.from === undefined || s.from <= 60), block = all.filter(s => s.kind === 'blockwerk')
  const pick: Record<Blend, (s: Stop) => boolean> = {
    none: () => false,
    plenum: s => (fam(s) === 'principal' && !(s.feet >= 32 && !pedal)) || ['mixture', 'cymbale', 'blockwerk'].includes(s.kind) || (pedal && (is(s, 16) && fam(s) !== 'reed' || (brass(s) && s.feet >= 8 && s.feet < 32))) || (!pedal && fam(s) === 'flute' && is(s, 16) && !all.some(q => fam(q) === 'principal' && is(q, 16))),
    principals: s => fam(s) === 'principal' && (pedal ? is(s, 16, 8) : is(s, 8, 4)),
    foundations: s => ['principal', 'flute', 'string'].includes(fam(s)) && !KINDS[s.kind].name.includes('céleste') && !('beat' in KINDS[s.kind]) && (is(s, 16, 8, 4) || (pedal && is(s, 32))),
    flutes: s => fam(s) === 'flute' && (pedal ? is(s, 16, 8) : is(s, 8, 4)) && s.kind !== 'quintadena',
    strings: s => fam(s) === 'string' && is(s, 8, 16) || (pedal && s.kind === 'bourdon' && is(s, 16)),
    reeds: s => brass(s) || (['principal', 'flute'].includes(fam(s)) && is(s, 16, 8, 4)),
    grandjeu: s => (pedal ? brass(s) && s.feet < 32 || (fam(s) === 'flute' && is(s, 16, 8)) : (brass(s) && is(s, 8, 4)) || s.kind === 'cornet' || (fam(s) === 'principal' && is(s, 4)) || (s.kind === 'cromorne')),
    cornet: s => s.kind === 'cornet' || (!all.some(q => q.kind === 'cornet') && ((fam(s) === 'flute' && is(s, 8, 4)) || s.kind === 'nasard' || s.kind === 'tierce' || s.kind === 'sesquialtera' || (fam(s) === 'principal' && is(s, 4)) || (s.kind === 'flute' && is(s, 2)))),
    cromorne: s => ['cromorne', 'krummhorn', 'dulcian', 'clarinette'].includes(s.kind) && is(s, 8) || (fam(s) === 'principal' && is(s, 4)) || (fam(s) === 'flute' && is(s, 8)),
    soft: () => false,
    tutti: s => !('beat' in KINDS[s.kind]) && !['voxhumana', 'regal', 'oboe', 'clarinette', 'quintadena', 'tierce', 'nasard'].includes(s.kind),
  }
  if (b === 'none') return []
  if (block.length) return block.concat(b === 'tutti' ? all : []).map(s => s.id)
  let got = b === 'soft' ? [] : all.filter(pick[b])
  const speaks = got.some(s => (s.feet <= 8.1 && s.feet >= 7.9) || (pedal && s.feet >= 15) || s.kind === 'cornet')
  const eight = all.filter(s => fam(s) !== 'mixture' && (pedal ? is(s, 16) : is(s, 8, 6))), quiet = [...eight].sort((x, y) => KINDS[x.kind].loud + (x.loud ?? 0) - KINDS[y.kind].loud - (y.loud ?? 0)).filter(s => !('beat' in KINDS[s.kind]) && fam(s) !== 'reed')
  if (b === 'soft') got = quiet.slice(0, 1)
  else if (!speaks && quiet.length) got = [quiet.at(-1)!, ...got]
  return (got.length ? got : all.slice(0, 1)).map(s => s.id)
}

/** What a player has set up before starting: stops, couplers, and which keyboards tremble. */
export interface Drawn { stops: string[]; couplers: number[]; tremble: DivisionId[] }
/** One blend over the whole organ, with the couplers that belong to it. */
export function whole(o: OrganDesign, b: Exclude<Blend, 'none'>): Drawn {
  const strong = ['plenum', 'reeds', 'tutti', 'grandjeu', 'foundations'].includes(b)
  return { stops: o.divisions.flatMap(d => blend(d, d.id === 'pedal' && (b === 'cornet' || b === 'cromorne' || b === 'strings') ? 'flutes' : b)), couplers: strong ? o.couplers.map((_, i) => i) : o.couplers.flatMap((c, i) => (c.on === 'pedal' && !o.divisions.find(d => d.id === 'pedal')?.stops.length ? [i] : [])), tremble: [] }
}
