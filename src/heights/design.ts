/** How people climb through the church. Lengths are metres. */
export interface HeightsDesign {
  /** Clear width of a step, from the newel to the wall. */
  width: number
  /** Height of a step that the builders aim for. Each flight then divides its own height evenly. */
  riser: number
  /** Which way a climber turns. */
  turn: 'clockwise' | 'anticlockwise'
  /** A way along the triforium, through the piers. */
  triforium: 'yes' | 'no'
  /** A ledge outside, at the foot of the high windows. */
  ledge: 'yes' | 'no'
  /** A way behind the parapet, at the head of the high walls. */
  gutter: 'yes' | 'no'
  /** Boards laid over the vaults, under the great roof. */
  boards: 'yes' | 'no'
}

export const HEIGHTS_DEFAULT: HeightsDesign = { width: 0.75, riser: 0.19, turn: 'clockwise', triforium: 'yes', ledge: 'yes', gutter: 'yes', boards: 'yes' }
/** What the sliders span; sources.md says which measured stairs they come from. */
export const SPAN = { width: [0.6, 1, 0.01], riser: [0.17, 0.24, 0.005] } as const
const CHOICES = { turn: ['clockwise', 'anticlockwise'], triforium: ['yes', 'no'], ledge: ['yes', 'no'], gutter: ['yes', 'no'], boards: ['yes', 'no'] } as const

/** Reads the choices from anywhere, falling back to the default for whatever makes no sense. */
export function readHeights(x: unknown): HeightsDesign {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...HEIGHTS_DEFAULT } as Record<string, unknown>
  for (const k of ['width', 'riser'] as const) { const v = src[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(SPAN[k][1], Math.max(SPAN[k][0], v)) }
  for (const k of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) if ((CHOICES[k] as readonly unknown[]).includes(src[k])) out[k] = src[k]
  return out as unknown as HeightsDesign
}
