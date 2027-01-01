/** The colours the Church gives her days, and cloth of gold, which may stand for white, red or green. */
export type Colour = 'white' | 'red' | 'green' | 'violet' | 'black' | 'gold'
type Yes = 'yes' | 'no'
/** The altar and everything round it. The number of steps and of candles stays with the church, as `altarSteps` and `altarCandles`. Lengths are metres. */
export interface SanctuaryDesign {
  /** Solid masonry, the same with arches carved on it, or a table on columns. */
  form: 'block' | 'arches' | 'columns'
  stone: 'limestone' | 'marble' | 'dark'
  wide: number; deep: number; high: number
  /** How thick the table is, and how many columns carry its front where it stands on columns. */
  slab: number; columns: number
  /** What covers the front. */
  front: 'bare' | 'cloth' | 'gold'
  colour: Colour
  /** How far it stands west of the place where the apse begins to bend. */
  forward: number
  tread: number; rise: number
  /** The top step, where the priest stands: before the altar, beside it, and behind it. */
  before: number; beside: number; back: number
  /** What rises behind the table. */
  behind: 'none' | 'retable' | 'winged' | 'dossal'
  backHigh: number
  over: 'none' | 'curtains' | 'ciborium'
  overHigh: number
  cross: 'altar' | 'rod' | 'hung'
  crossHigh: number
  lights: 'altar' | 'floor'
  /** Two tall candles at the foot of the steps. */
  standards: Yes
  /** Where the Blessed Sacrament is kept. */
  sacrament: 'hung' | 'tabernacle' | 'tower' | 'chapel'
  towerHigh: number
  lamps: number
  /** Relics shut in the stone, seen under the table, or in a shrine raised behind it. */
  relics: 'sealed' | 'seen' | 'raised'
  credence: Yes; piscina: Yes
  /** Raised places to read from: one to the north, or one on each side. */
  ambo: 'none' | 'one' | 'two'
  rail: 'none' | 'brass' | 'stone'
  paving: 'church' | 'tiles' | 'rounds'
  /** The veil of Lent, hung between the choir and the altar. */
  lent: Yes
  /** An altar west of the screen, near the people. */
  people: Yes
}

/** As the sources show the high altar of a French cathedral in the thirteenth century. sources.md says which. */
export const SANCTUARY_DEFAULT: SanctuaryDesign = {
  form: 'arches', stone: 'limestone', wide: 3.2, deep: 1.15, high: 1, slab: 0.14, columns: 4, front: 'bare', colour: 'white', forward: 0.2, tread: 0.36, rise: 0.16, before: 1.5, beside: 0.5, back: 0.9,
  behind: 'none', backHigh: 1.2, over: 'curtains', overHigh: 2.9, cross: 'altar', crossHigh: 0.9, lights: 'altar', standards: 'yes', sacrament: 'hung', towerHigh: 9, lamps: 1, relics: 'raised', credence: 'yes', piscina: 'yes', ambo: 'none', rail: 'none', paving: 'tiles', lent: 'no', people: 'no',
}
/** What the sliders span, and how finely. */
export const SPAN = {
  wide: [1.2, 5, 0.05], deep: [0.6, 1.8, 0.05], high: [0.85, 1.2, 0.01], slab: [0.06, 0.3, 0.01], columns: [2, 7, 1], forward: [0, 9, 0.1], tread: [0.25, 0.6, 0.01], rise: [0.1, 0.22, 0.01], before: [0.6, 3, 0.05], beside: [0.1, 2, 0.05], back: [0.1, 2, 0.05],
  backHigh: [0.3, 5, 0.05], overHigh: [2.2, 9, 0.1], crossHigh: [0.35, 3.5, 0.05], towerHigh: [4, 20, 0.5], lamps: [1, 7, 1],
} as const
export type Size = keyof typeof SPAN
export const PICKS = {
  form: ['block', 'arches', 'columns'], stone: ['limestone', 'marble', 'dark'], front: ['bare', 'cloth', 'gold'], colour: ['white', 'red', 'green', 'violet', 'black', 'gold'], behind: ['none', 'retable', 'winged', 'dossal'], over: ['none', 'curtains', 'ciborium'], cross: ['altar', 'rod', 'hung'], lights: ['altar', 'floor'],
  standards: ['yes', 'no'], sacrament: ['hung', 'tabernacle', 'tower', 'chapel'], relics: ['sealed', 'seen', 'raised'], credence: ['yes', 'no'], piscina: ['yes', 'no'], ambo: ['none', 'one', 'two'], rail: ['none', 'brass', 'stone'], paving: ['church', 'tiles', 'rounds'], lent: ['yes', 'no'], people: ['yes', 'no'],
} as const satisfies { [K in Exclude<keyof SanctuaryDesign, Size>]: readonly SanctuaryDesign[K][] }

/** Reads the choices from anywhere, falling back to the default for whatever makes no sense. */
export function readSanctuary(x: unknown): SanctuaryDesign {
  const s = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...SANCTUARY_DEFAULT } as Record<string, unknown>
  for (const [k, [a, b, step]] of Object.entries(SPAN)) { const v = s[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(b, Math.max(a, step === 1 ? Math.round(v) : v)) }
  for (const [k, all] of Object.entries(PICKS)) if ((all as readonly unknown[]).includes(s[k])) out[k] = s[k]
  return out as unknown as SanctuaryDesign
}

/** A whole sanctuary to begin from, after a real one or after a rule. `church` is what it asks of the building. */
export interface Scheme { id: string; name: string; note: string; /** Said where it is later than the High Gothic. */ later?: string; design: SanctuaryDesign; church: { altarSteps: number; altarCandles: number } }
const scheme = (id: string, name: string, note: string, altarSteps: number, altarCandles: number, p: Partial<SanctuaryDesign>, later?: string): Scheme => ({ id, name, note, ...(later ? { later } : {}), design: { ...SANCTUARY_DEFAULT, ...p }, church: { altarSteps, altarCandles } })
export const SCHEMES: Scheme[] = [
  scheme('period', 'A Gothic high altar', 'Two candles, a cross, curtains, and the Sacrament hung above the table.', 3, 2, {}),
  scheme('chartres', 'After Chartres', 'Very wide and without a retable. Angels on copper columns, a small gold cross on a rod.', 3, 2, { wide: 4.4, deep: 1.3, form: 'block', front: 'cloth', colour: 'gold', cross: 'rod', crossHigh: 0.5, relics: 'sealed', beside: 0.45 }),
  scheme('paris', 'After Paris', 'A plain altar with a cloth front between four angels, and a shrine on tall pillars behind.', 3, 2, { wide: 3, form: 'block', front: 'cloth', colour: 'red', relics: 'raised' }),
  scheme('arras', 'After Arras', 'White marble and silver, a low retable, and an angel that holds the hanging pyx.', 3, 2, { stone: 'marble', behind: 'retable', backHigh: 1, relics: 'sealed', wide: 3.4 }),
  scheme('rome', 'Under a canopy of stone', 'Four pillars carry a gabled roof over the altar, as Rome kept it.', 3, 6, { over: 'ciborium', overHigh: 5.4, form: 'columns', stone: 'marble', wide: 2.4, columns: 3, beside: 0.9, before: 1.6, relics: 'seen', lights: 'altar', sacrament: 'hung' }),
  scheme('wings', 'Painted wings', 'A tall altarpiece that is opened for feasts and shut in Lent.', 3, 4, { behind: 'winged', backHigh: 2.8, over: 'none', sacrament: 'tower', cross: 'altar', crossHigh: 0.8, relics: 'sealed', form: 'block', front: 'cloth' }, 'Wings came in from the fourteenth century, and towers for the Sacrament after that.'),
  scheme('trent', 'After the Council of Trent', 'Six candles, a tabernacle in the middle of the altar, and a rail where the people kneel.', 3, 6, { sacrament: 'tabernacle', behind: 'retable', backHigh: 2.2, over: 'none', cross: 'altar', crossHigh: 1.5, rail: 'stone', relics: 'sealed', front: 'cloth' }, 'The tabernacle fixed on the altar spread from the sixteenth century, and so did the rail.'),
  scheme('missal', 'By today’s Missal', 'An altar to walk round, seen from every side, with one place for the Word.', 3, 4, { forward: 4.4, form: 'arches', wide: 2.4, deep: 1.2, back: 1.6, before: 1.5, over: 'none', cross: 'hung', crossHigh: 2, lights: 'floor', standards: 'no', sacrament: 'tower', towerHigh: 6, relics: 'sealed', ambo: 'one', paving: 'rounds' }, 'The General Instruction of the Roman Missal, chapter V, is of our own time.'),
]
/** The scheme a sanctuary still follows to the letter, if any. */
export const schemeOf = (s: SanctuaryDesign, steps: number, candles: number) => SCHEMES.find(q => q.church.altarSteps === steps && q.church.altarCandles === candles && (Object.keys(q.design) as (keyof SanctuaryDesign)[]).every(k => q.design[k] === s[k]))
