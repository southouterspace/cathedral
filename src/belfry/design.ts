import { crownOf, readStage, STAGE_CHOICES, STAGE_DEFAULT, STAGE_HARD, STAGE_RANGE, clampStage, isStage, type Crown, type Opening, type Stage, type StageMeasure } from './stage'
export type { Opening }

export type BellShape = 'beehive' | 'sugarloaf' | 'gothic'
export type Hanging = 'swing' | 'balanced' | 'still' | 'full'
/** What one bell has of its own. What is left out follows the rest of the ring. */
export interface BellOwn {
  name?: string
  /** Raised letters round its shoulder. */
  text?: string
  shape?: BellShape; rib?: 'light' | 'medium' | 'heavy'; tall?: number
  hanging?: Hanging
  /** Degrees to either side. */
  swing?: number
  way?: 'x' | 'z'; tower?: 'north' | 'south'
  /** Its storey in the frame, and the middle of its axle measured from the middle of the tower, south and west. */
  tier?: number; x?: number; z?: number
}

/** The belfry as someone designs it. Lengths are metres and angles are degrees. */
export interface BelfryDesign extends Stage {
  /** What the north tower has otherwise than the south. */
  north: Partial<Stage>
  /** Bell by bell, greatest first. */
  bells: BellOwn[]
  shape: BellShape
  /** Height of the bells against the usual for their shape. */
  tall: number
  /** Pairs of raised rules, the loops they hang by, and the sign cast on the waist. */
  rules: number; loops: 'six' | 'four' | 'none'; badge: 'none' | 'cross' | 'lily' | 'star'
  /** Which tower holds the bells. Shared between both, the greatest hang in the south, as at Notre-Dame. */
  place: 'north' | 'south' | 'both'
  count: number
  /** Mouth of the greatest bell. */
  largest: number
  tuning: 'chant' | 'scale' | 'chord' | 'own'
  /** Mouths chosen one by one, when the tuning is `own`. */
  own: number[]
  /** How thick the bronze is cast for its width. */
  rib: 'light' | 'medium' | 'heavy'
  hanging: Hanging
  /** How far the greatest bell swings to either side. Smaller bells swing a little further, in step with the tables. */
  swing: number
  axis: 'east-west' | 'north-south' | 'crossed'
  frame: 'free' | 'walls'
  bracing: 'posts' | 'crosses'
  /** Side of the main timbers. */
  timber: number
  /** Thickness of the sloping braces and of the posts between them, as shares of the main timbers. */
  brace: number; post: number
  joints: 'pegged' | 'strapped'
  /** Height left over the highest swing in every storey. */
  headroom: number
  /** Room between the frame and the walls. */
  clearance: number
  /** Foot of the frame, as a share of the way up the bell chamber. */
  seat: number
  /** Slope of the louvres from the level, and the height from one to the next. 0 leaves the openings bare. */
  slope: number
  gap: number
  covering: 'oak' | 'lead' | 'slate'
  /** Depth of a board from edge to edge, its thickness, and how far it is set back from the face of the wall, or from the stone bars. */
  board: number; boardThick: number; recess: number
  edge: 'plain' | 'teeth' | 'scallops' | 'pierced'
}

/** One tower, as the church gives it. x is south, z is west, and heights are above the ground. */
export interface Tower {
  id: 'north' | 'south'; name: string; x: number; z: number
  /** Clear width of the bell chamber, and the thickness of its walls. */
  inside: number; wall: number
  floor: number; height: number
  /** Where the tower rises clear of the church, and the top of its walls. */
  base: number; top: number
  spire: number; density: number; /** Rows of openings from the lowest up, and the share that their stone bars leave clear. */
  openings: Opening[]; clear: number; crown: Crown
}

export const BELFRY_DEFAULT: BelfryDesign = {
  place: 'both', count: 4, largest: 1.5, tuning: 'chant', own: [], rib: 'heavy', hanging: 'swing', swing: 58, axis: 'east-west',
  frame: 'free', bracing: 'posts', timber: 0.32, clearance: 0.4, seat: 0, slope: 45, gap: 0.5, covering: 'lead',
  brace: 1, post: 1, joints: 'pegged', headroom: 0.35, board: 0.75, boardThick: 0.045, recess: 0.08, edge: 'plain',
  shape: 'gothic', tall: 1, rules: 2, loops: 'six', badge: 'cross', bells: [], north: {}, ...STAGE_DEFAULT,
}

/** What the sliders span. A typed value may go past them, as far as HARD. */
export const RANGE = {
  count: [1, 12, 1], largest: [0.5, 2.7, 0.01], swing: [20, 85, 1], timber: [0.15, 0.6, 0.01], clearance: [0.1, 1, 0.05], seat: [0, 0.6, 0.01], slope: [25, 65, 1], gap: [0, 1, 0.05],
  brace: [0.5, 1.2, 0.01], post: [0.6, 1.3, 0.01], headroom: [0.1, 2, 0.05], board: [0.2, 1.2, 0.01], boardThick: [0.02, 0.12, 0.005], recess: [0, 0.8, 0.01], tall: [0.85, 1.2, 0.01], rules: [0, 5, 1], ...STAGE_RANGE,
} as const
export type Measure = keyof typeof RANGE
const HARD: Record<Measure, [number, number]> = { count: [1, 12], largest: [0.25, 4], swing: [5, 120], timber: [0.08, 1.2], clearance: [0, 3], seat: [0, 0.9], slope: [0, 80], gap: [0, 3],
  brace: [0.2, 2], post: [0.2, 2], headroom: [0, 6], board: [0.05, 3], boardThick: [0.01, 0.4], recess: [0, 4], tall: [0.5, 2], rules: [0, 8], ...STAGE_HARD }
export const clampBelfry = (k: Measure, v: number) => { const c = Math.min(HARD[k][1], Math.max(HARD[k][0], v)); return k === 'count' || k === 'rules' ? Math.round(c) : isStage(k) ? clampStage(k as StageMeasure, c) : c }

const CHOICES: { [K in keyof BelfryDesign]?: readonly string[] } = {
  place: ['north', 'south', 'both'], tuning: ['chant', 'scale', 'chord', 'own'], rib: ['light', 'medium', 'heavy'], hanging: ['swing', 'balanced', 'still', 'full'],
  axis: ['east-west', 'north-south', 'crossed'], frame: ['free', 'walls'], bracing: ['posts', 'crosses'], covering: ['oak', 'lead', 'slate'], joints: ['pegged', 'strapped'], edge: ['plain', 'teeth', 'scallops', 'pierced'],
  shape: ['beehive', 'sugarloaf', 'gothic'], loops: ['six', 'four', 'none'], badge: ['none', 'cross', 'lily', 'star'], ...STAGE_CHOICES,
}
/** Letters that the founder has, and as many as will ever go round a bell. */
export const lettersOf = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 +.]/g, '').slice(0, 90)
function readBells(x: unknown): BellOwn[] {
  const num = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : undefined), one = <T extends string>(v: unknown, of: readonly T[]) => (of.includes(v as T) ? (v as T) : undefined)
  return (Array.isArray(x) ? x : []).slice(0, 12).map(b => {
    const q = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>, out: BellOwn = {
      name: typeof q.name === 'string' ? q.name.slice(0, 40) : undefined, text: typeof q.text === 'string' ? q.text.slice(0, 90) : undefined, shape: one(q.shape, ['beehive', 'sugarloaf', 'gothic'] as const), rib: one(q.rib, ['light', 'medium', 'heavy'] as const), tall: num(q.tall, 0.5, 2),
      hanging: one(q.hanging, ['swing', 'balanced', 'still', 'full'] as const), swing: num(q.swing, 5, 150), way: one(q.way, ['x', 'z'] as const), tower: one(q.tower, ['north', 'south'] as const), tier: num(q.tier, 0, 11), x: num(q.x, -30, 30), z: num(q.z, -30, 30),
    }
    if (out.tier !== undefined) out.tier = Math.round(out.tier)
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as BellOwn
  })
}

/** Reads a belfry from anywhere, keeping what makes sense and falling back to the default for the rest. */
export function readBelfry(x: unknown): BelfryDesign {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...BELFRY_DEFAULT } as Record<string, unknown>
  for (const k of Object.keys(BELFRY_DEFAULT) as (keyof BelfryDesign)[]) {
    const v = src[k]
    if (k === 'north') out.north = readStage(v)
    else if (k === 'bells') out.bells = readBells(v)
    else if (k === 'own') { if (Array.isArray(v)) out.own = v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 12).map(n => clampBelfry('largest', n)) }
    else if (k in RANGE) { if (typeof v === 'number' && Number.isFinite(v)) out[k] = clampBelfry(k as Measure, v) }
    else if (CHOICES[k]!.includes(v as string)) out[k] = v
  }
  return out as unknown as BelfryDesign
}

/** A west tower of the usual size, for when no church is at hand. */
export const typicalTowers = (): Tower[] => (['north', 'south'] as const).map((id, i) => ({
  id, name: id === 'north' ? 'North tower' : 'South tower', x: (i ? 1 : -1) * 12.4, z: 72, inside: 6.3, wall: 1.15, floor: 42, height: 19, base: 39, top: 61.5, spire: 42, density: 2300,
  openings: [{ at: [-1.35, 1.35], width: 2.1, sill: 44, spring: 56, rise: 2 }], clear: 1, crown: crownOf(STAGE_DEFAULT, 42, 4.3, 3.6, 2300),
}))
