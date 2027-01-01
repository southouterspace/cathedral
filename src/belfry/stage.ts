/**
 * The bell stage of a tower and everything above it, as someone designs it. Lengths are metres unless a comment says that
 * they are shares. The height of the towers, their walls, the number of openings and the height of the spire belong to
 * the church itself (BayDesign), because its other parts read them too.
 */
export interface Stage {
  /** Storeys of openings, one over the other. */
  rows: number
  /** Share of a face that its openings take, and share of each storey's height. */
  openWide: number; openTall: number
  /** Rise of the arch against half its width. 1 is a round arch. */
  sharp: number
  /** Lights that stone bars divide each opening into, foils in the circle above them, and weight of the bars. */
  lights: number; foils: number; bars: number
  /** Small lobes cut into the head of every light. */
  cusps: 'yes' | 'no'
  /** Rolls of moulding round each opening, and whether they stand on shafts with capitals. */
  rolls: number; shafts: 'yes' | 'no'
  /** What stands over each arch, and how steep it is. */
  hood: 'none' | 'label' | 'gable' | 'ogee'; hoodTall: number
  /** How far the corner buttresses stand out, against the usual. 0 leaves plain corners. */
  buttress: number
  parapet: 'none' | 'plain' | 'pierced' | 'quatrefoils' | 'battlements'; parapetHigh: number
  gargoyles: 'yes' | 'no'
  corners: 'none' | 'pinnacles' | 'turrets'; cornerTall: number
  top: 'flat' | 'stone' | 'openwork' | 'lead' | 'pyramid' | 'saddle'
  /** The eight-sided storey under a spire, as a share of the spire's height. */
  lantern: number
  /** Width of the spire's foot, as a share of the room there is for it. */
  spireWide: number
  /** Height of this tower's spire against the height set for both. */
  spireShare: number
  arris: 'plain' | 'roll' | 'crockets'
  /** Rows of gabled windows on the spire. */
  lucarnes: number
  finial: 'none' | 'cross' | 'cock' | 'both'
}
/** Both towers alike, but for what the north one has of its own. */
export type Stages = Stage & { north?: Partial<Stage> }

export const STAGE_DEFAULT: Stage = {
  rows: 1, openWide: 0.62, openTall: 0.8, sharp: 1.8, lights: 2, foils: 4, bars: 0.16, cusps: 'yes', rolls: 2, shafts: 'yes', hood: 'label', hoodTall: 1,
  buttress: 1, parapet: 'pierced', parapetHigh: 1.1, gargoyles: 'yes', corners: 'pinnacles', cornerTall: 1,
  top: 'stone', lantern: 0.12, spireWide: 1, spireShare: 1, arris: 'crockets', lucarnes: 1, finial: 'cross',
}
export const STAGE_RANGE = {
  rows: [1, 3, 1], openWide: [0.3, 0.9, 0.01], openTall: [0.4, 0.94, 0.01], sharp: [1, 2.4, 0.01], lights: [1, 4, 1], foils: [3, 8, 1], bars: [0.08, 0.3, 0.01], rolls: [0, 5, 1], hoodTall: [0.4, 2, 0.05],
  buttress: [0, 1.6, 0.05], parapetHigh: [0.6, 2.5, 0.05], cornerTall: [0.4, 2, 0.05], lantern: [0, 0.5, 0.01], spireWide: [0.5, 1, 0.01], spireShare: [0.3, 1.6, 0.01], lucarnes: [0, 4, 1],
} as const
export type StageMeasure = keyof typeof STAGE_RANGE
export const STAGE_HARD: Record<StageMeasure, [number, number]> = {
  rows: [1, 5], openWide: [0.1, 0.96], openTall: [0.2, 0.96], sharp: [1, 4], lights: [1, 8], foils: [3, 12], bars: [0.04, 0.6], rolls: [0, 8], hoodTall: [0.1, 4],
  buttress: [0, 3], parapetHigh: [0.3, 5], cornerTall: [0.1, 4], lantern: [0, 0.8], spireWide: [0.25, 1], spireShare: [0, 3], lucarnes: [0, 8],
}
export const STAGE_CHOICES = {
  cusps: ['yes', 'no'], shafts: ['yes', 'no'], hood: ['none', 'label', 'gable', 'ogee'], parapet: ['none', 'plain', 'pierced', 'quatrefoils', 'battlements'], gargoyles: ['yes', 'no'],
  corners: ['none', 'pinnacles', 'turrets'], top: ['flat', 'stone', 'openwork', 'lead', 'pyramid', 'saddle'], arris: ['plain', 'roll', 'crockets'], finial: ['none', 'cross', 'cock', 'both'],
} as const
export type StageChoice = keyof typeof STAGE_CHOICES
export const STAGE_KEYS = Object.keys(STAGE_DEFAULT) as (keyof Stage)[]
const COUNTS = new Set<string>(['rows', 'lights', 'foils', 'rolls', 'lucarnes'])
export const isStage = (k: string): k is keyof Stage => k in STAGE_DEFAULT
export const clampStage = (k: StageMeasure, v: number) => { const c = Math.min(STAGE_HARD[k][1], Math.max(STAGE_HARD[k][0], v)); return COUNTS.has(k) ? Math.round(c) : c }

/** What makes sense of a stage read from anywhere. */
export function readStage(x: unknown): Partial<Stage> {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out: Record<string, unknown> = {}
  for (const k of STAGE_KEYS) { const v = src[k]; if (k in STAGE_RANGE) { if (typeof v === 'number' && Number.isFinite(v)) out[k] = clampStage(k as StageMeasure, v) } else if ((STAGE_CHOICES[k as StageChoice] as readonly string[]).includes(v as string)) out[k] = v }
  return out as Partial<Stage>
}
/** Only what the masons need of a belfry, so that new bells do not send them to work. */
export function stagesOf(d: Stage & { north?: Partial<Stage> }): Stages { return { ...(Object.fromEntries(STAGE_KEYS.map(k => [k, d[k]])) as unknown as Stage), ...(d.north && Object.keys(d.north).length ? { north: d.north } : {}) } }
export const stageAt = (s: Stages, id: 'north' | 'south'): Stage => (id === 'north' && s.north ? { ...s, ...s.north } : s)

/** One row of openings, alike on every face. Heights are above the ground, and `at` runs across the face from its middle. */
export interface Opening { at: number[]; width: number; sill: number; spring: number; rise: number }
/** Width of a corner buttress, half of it. */
export const buttressHalf = (s: Stage) => (s.buttress <= 0.02 ? 0.14 : 0.72 * Math.min(1.15, 0.45 + 0.55 * s.buttress))

/** Lays out the openings of a bell chamber from y0 to y1 in a tower that is `half` wide each way. `free` is the half width clear of a stair. */
export function openingsOf(s: Stage, count: number, y0: number, y1: number, half: number, free = Infinity): Opening[] {
  const n = Math.max(1, Math.round(count)), room = Math.max(0.5, Math.min(half * 0.95, half - 2 * buttressHalf(s) - 0.06, free - 0.15)), wide = Math.min(room, half * s.openWide), pitch = (2 * wide) / n
  const a = n === 1 ? wide * 0.9 : Math.min((pitch / 2) * 0.86, pitch / 2 - 0.12), each = (y1 - y0) / s.rows
  return Array.from({ length: s.rows }, (_, i) => {
    const foot = y0 + each * i, slack = each * (1 - s.openTall), sill = foot + slack * 0.45, top = foot + each - Math.max(0.35, slack * 0.55), rise = Math.min(a * s.sharp, Math.max(0.3, (top - sill) * 0.75))
    return { at: Array.from({ length: n }, (_, j) => (j - (n - 1) / 2) * pitch), width: 2 * a, sill, spring: Math.max(sill + 0.1, top - rise), rise }
  })
}
/** Share of an opening that its bars and cusps leave clear. */
export const clearOf = (s: Stage, o: Opening) => (s.lights < 2 && s.cusps === 'no' ? 1 : Math.max(0.35, 1 - (s.bars * (s.lights + 1)) / o.width - (s.lights > 1 ? 0.1 : 0) - (s.cusps === 'yes' ? 0.04 : 0)))

export const G = 9.81
/** Oak, boards and lead on a slope, N/m². */
const LEADED = 1600
/** What stands over the walls of a tower. Weights are in newtons and lengths in metres. */
export interface Crown {
  kind: Stage['top']
  /** Height of the eight-sided storey, of the spire or roof over it, and its width at the foot, flat to flat. */
  drum: number; spire: number; wide: number
  /** Weight of both, and the height of its middle above the walls. */
  weight: number; middle: number
  /** What the wind finds to push on, as a share of a solid spire of that outline. */
  sail: number
  /** Thickness of a stone shell, or 0 where oak carries it. */
  shell: number
}
/** Reckons a crown for a tower whose walls are `half` from the middle and whose spire may stand on `reach`. */
export function crownOf(s: Stage, height: number, half: number, reach: number, density: number): Crown {
  const H = height * s.spireShare, flat = s.top === 'flat' || H < 2
  if (flat) return { kind: 'flat', drum: 0, spire: 0, wide: 0, weight: 0, middle: 0, sail: 0, shell: 0 }
  const eight = s.top === 'stone' || s.top === 'openwork' || s.top === 'lead', wide = eight ? 2 * reach * s.spireWide : 2 * reach, drum = eight ? H * s.lantern : 0, spire = H - drum, solid = drum < 3
  const walls = eight ? 0.83 * 4 * wide * (solid ? 0.7 : 0.55) * drum * density * G * (solid ? 1 : 0.6) : 0
  const slope = eight ? 0.83 * 4 * (wide / 2) * Math.hypot(spire, wide / 2) : s.top === 'pyramid' ? 2 * wide * Math.hypot(spire, wide / 2) : 2 * wide * Math.hypot(spire, wide / 2)
  const shell = s.top === 'stone' ? 0.46 : s.top === 'openwork' ? 0.4 : 0, gables = s.top === 'saddle' ? wide * spire * 0.5 * density * G : 0
  const over = shell ? slope * shell * density * G * (s.top === 'openwork' ? 0.55 : 1) : slope * LEADED + gables
  const weight = walls + over, middle = weight ? (walls * (drum / 2) + over * (drum + spire / 3)) / weight : 0
  return { kind: s.top, drum, spire, wide, weight, middle, sail: s.top === 'openwork' ? 0.7 : 1, shell }
}
