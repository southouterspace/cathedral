import type { Side } from './beside'
import type { CryptKind } from './crypt'

/** What a chapel holds, and how its niches are shaped. Lengths are metres. */
export interface Fit {
  /** Arches on little shafts along the foot of the walls, over a stone bench. */
  arcade: 'yes' | 'no'
  /** Two basins south of the altar, where the priest washed his hands and the cup. */
  piscina: 'yes' | 'no'
  /** A cupboard in the north wall for the vessels. */
  aumbry: 'yes' | 'no'
  /** Saints on the side walls: in a frame that stands out from the wall, or in a hollow cut into it. */
  statues: 'framed' | 'cut' | 'none'
  /** A tomb under an arch in the north wall. */
  tomb: 'yes' | 'no'
  /** Clear width of a niche. */
  width: number
  /** From the feet of the saint to the peak of the gable. */
  height: number
  /** How far a frame stands out, or a hollow goes in. */
  depth: number
  /** Height of the saint's feet above the floor. */
  foot: number
  head: 'round' | 'pointed' | 'cusped'
  /** Little shafts at each side. */
  shafts: number
  /** Steepness of the gable, against its usual one. 0 leaves a level top. */
  gable: number
  /** Leaf hooks on the gable, against their usual number. */
  leaves: number
  back: 'stone' | 'blue' | 'gold'
  candle: 'yes' | 'no'
}
export interface ChapelsDesign extends Fit {
  /** Chapels between the buttresses of the nave, the choir, or both. */
  side: Side
  /** Bays by which the Lady chapel reaches out beyond the others. */
  lady: number
  /** A room under the choir: a chamber for a shrine under the high altar, or a hall of columns with the choir raised over it. */
  crypt: CryptKind
  /** How far the galleries of a ring crypt run: under the choir, or under the nave as well. */
  gallery: 'choir' | 'whole'
  /** The heads of its columns: blocks rounded beneath, or carved with leaves. */
  heads: 'block' | 'leaves'
  /** How thick those columns are, in metres. */
  column: number
  /** Whether the footings of the piers beside a crypt go down to its floor, or stay as they were. */
  footings: 'deep' | 'shallow'
  /** Chapels fitted out by themselves. Those of the apse go by number, and 1 is the Lady chapel. Those between the buttresses go by arm, side and number, as in ns2, counted from the crossing. */
  alone: Record<string, Partial<Fit>>
}

export const FIT_DEFAULT: Fit = { arcade: 'yes', piscina: 'yes', aumbry: 'yes', statues: 'framed', tomb: 'yes', width: 0.95, height: 3.5, depth: 0.5, foot: 2.4, head: 'cusped', shafts: 1, gable: 1, leaves: 1, back: 'stone', candle: 'yes' }
export const CHAPELS_DEFAULT: ChapelsDesign = { ...FIT_DEFAULT, side: 'none', lady: 0, crypt: 'none', gallery: 'choir', heads: 'block', column: 0.36, footings: 'deep', alone: {} }
/** Thickness of the columns in a crypt, m. */
export const COLUMNS = { least: 0.24, most: 0.7, step: 0.02 }
/** What the sliders span; sources.md says where the sizes come from. */
export const SPAN = { width: [0.7, 1.5, 0.05], height: [2.2, 5, 0.1], depth: [0.25, 0.7, 0.05], foot: [1.2, 3.2, 0.1], shafts: [0, 3, 1], gable: [0, 2, 0.1], leaves: [0, 2.5, 0.1] } as const
const CHOICES = { arcade: ['yes', 'no'], piscina: ['yes', 'no'], aumbry: ['yes', 'no'], statues: ['framed', 'cut', 'none'], tomb: ['yes', 'no'], head: ['round', 'pointed', 'cusped'], back: ['stone', 'blue', 'gold'], candle: ['yes', 'no'] } as const

export const SIDES: Side[] = ['none', 'nave', 'choir', 'both'], CRYPTS: CryptKind[] = ['none', 'shrine', 'hall', 'ring']

function readFit(x: unknown): Partial<Fit> {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out: Record<string, unknown> = {}
  for (const k of Object.keys(SPAN) as (keyof typeof SPAN)[]) { const v = src[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(SPAN[k][1], Math.max(SPAN[k][0], k === 'shafts' ? Math.round(v) : v)) }
  for (const k of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) if ((CHOICES[k] as readonly unknown[]).includes(src[k])) out[k] = src[k]
  return out as Partial<Fit>
}
/** Reads the choices from anywhere, falling back to the default for whatever makes no sense. */
export function readChapels(x: unknown): ChapelsDesign {
  const alone: ChapelsDesign['alone'] = {}, given = (x as { alone?: unknown } | null)?.alone
  if (given && typeof given === 'object') for (const [k, v] of Object.entries(given).slice(0, 80)) { const f = readFit(v); if (/^(\d{1,2}|[nc][ns]\d{1,2})$/.test(k) && Object.keys(f).length) alone[k] = f }
  const { side, lady, crypt, heads, gallery, column, footings } = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  return { ...FIT_DEFAULT, ...readFit(x), side: SIDES.find(s => s === side) ?? 'none', lady: typeof lady === 'number' && Number.isFinite(lady) ? Math.min(3, Math.max(0, Math.round(lady))) : 0, crypt: CRYPTS.find(c => c === crypt) ?? 'none', gallery: gallery === 'whole' ? 'whole' : 'choir', heads: heads === 'leaves' ? 'leaves' : 'block', column: typeof column === 'number' && Number.isFinite(column) ? Math.min(COLUMNS.most, Math.max(COLUMNS.least, column)) : 0.36, footings: footings === 'shallow' ? 'shallow' : 'deep', alone }
}

/** What one chapel holds, whether shaped with the others or by itself. */
export const fitOf = (c: ChapelsDesign, n: number | string): Fit => ({ ...commonOf(c), ...c.alone[n] })
export const commonOf = ({ alone: _a, side: _s, lady: _l, crypt: _c, heads: _h, gallery: _g, column: _r, footings: _f, ...fit }: ChapelsDesign): Fit => fit
/** The name of a chapel between the buttresses, by its arm, its side and its bay. */
export const keyOf = (arm: 'nave' | 'choir', side: 'south' | 'north', i: number) => `${arm[0]}${side[0]}${i}`
/** The number of the chapel on each side of the apse: the one on the axis first, then outwards, south before north. */
export function numbered(sides: number): number[] {
  const mid = (sides - 1) / 2, order = Array.from({ length: sides }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b), out: number[] = []
  order.forEach((side, i) => { out[side] = i + 1 })
  return out
}
