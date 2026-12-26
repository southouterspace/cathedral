/** The belfry as someone designs it. Lengths are metres and angles are degrees. */
export interface BelfryDesign {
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
  hanging: 'swing' | 'balanced' | 'still' | 'full'
  /** How far the greatest bell swings to either side. Smaller bells swing a little further, in step with the tables. */
  swing: number
  axis: 'east-west' | 'north-south' | 'crossed'
  frame: 'free' | 'walls'
  bracing: 'posts' | 'crosses'
  /** Side of the main timbers. */
  timber: number
  /** Room between the frame and the walls. */
  clearance: number
  /** Foot of the frame, as a share of the way up the bell chamber. */
  seat: number
  /** Slope of the louvres from the level, and the height from one to the next. 0 leaves the openings bare. */
  slope: number
  gap: number
  covering: 'oak' | 'lead'
}

export interface Opening { at: number[]; width: number; sill: number; spring: number; rise: number }
/** One tower, as the church gives it. x is south, z is west, and heights are above the ground. */
export interface Tower {
  id: 'north' | 'south'; name: string; x: number; z: number
  /** Clear width of the bell chamber, and the thickness of its walls. */
  inside: number; wall: number
  floor: number; height: number
  /** Where the tower rises clear of the church, and the top of its walls. */
  base: number; top: number
  spire: number; density: number; opening: Opening
}

export const BELFRY_DEFAULT: BelfryDesign = {
  place: 'both', count: 4, largest: 1.5, tuning: 'chant', own: [], rib: 'heavy', hanging: 'swing', swing: 58, axis: 'east-west',
  frame: 'free', bracing: 'posts', timber: 0.32, clearance: 0.4, seat: 0, slope: 45, gap: 0.5, covering: 'lead',
}

/** What the sliders span. A typed value may go past them, as far as HARD. */
export const RANGE = {
  count: [1, 12, 1], largest: [0.5, 2.7, 0.01], swing: [20, 85, 1], timber: [0.15, 0.6, 0.01], clearance: [0.1, 1, 0.05], seat: [0, 0.6, 0.01], slope: [25, 65, 1], gap: [0, 1, 0.05],
} as const
export type Measure = keyof typeof RANGE
const HARD: Record<Measure, [number, number]> = { count: [1, 12], largest: [0.25, 4], swing: [5, 120], timber: [0.08, 1.2], clearance: [0, 3], seat: [0, 0.9], slope: [0, 80], gap: [0, 3] }
export const clampBelfry = (k: Measure, v: number) => { const c = Math.min(HARD[k][1], Math.max(HARD[k][0], v)); return k === 'count' ? Math.round(c) : c }

const CHOICES: { [K in keyof BelfryDesign]?: readonly string[] } = {
  place: ['north', 'south', 'both'], tuning: ['chant', 'scale', 'chord', 'own'], rib: ['light', 'medium', 'heavy'], hanging: ['swing', 'balanced', 'still', 'full'],
  axis: ['east-west', 'north-south', 'crossed'], frame: ['free', 'walls'], bracing: ['posts', 'crosses'], covering: ['oak', 'lead'],
}

/** Reads a belfry from anywhere, keeping what makes sense and falling back to the default for the rest. */
export function readBelfry(x: unknown): BelfryDesign {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...BELFRY_DEFAULT } as Record<string, unknown>
  for (const k of Object.keys(BELFRY_DEFAULT) as (keyof BelfryDesign)[]) {
    const v = src[k]
    if (k === 'own') { if (Array.isArray(v)) out.own = v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 12).map(n => clampBelfry('largest', n)) }
    else if (k in RANGE) { if (typeof v === 'number' && Number.isFinite(v)) out[k] = clampBelfry(k as Measure, v) }
    else if (CHOICES[k]!.includes(v as string)) out[k] = v
  }
  return out as unknown as BelfryDesign
}

/** A west tower of the usual size, for when no church is at hand. */
export const typicalTowers = (): Tower[] => (['north', 'south'] as const).map((id, i) => ({
  id, name: id === 'north' ? 'North tower' : 'South tower', x: (i ? 1 : -1) * 12.4, z: 72, inside: 6.3, wall: 1.15, floor: 42, height: 19, base: 39, top: 61.5, spire: 42, density: 2300,
  opening: { at: [-1.35, 1.35], width: 2.1, sill: 44, spring: 56, rise: 2 },
}))
