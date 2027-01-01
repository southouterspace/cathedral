import { readReal, type Real } from './real'

/** Lie of the land before anyone digs: open and level, tilted one way, falling at an edge, falling on three sides, or all round, or as it was measured at a real place. */
export type Form = 'level' | 'slope' | 'bank' | 'spur' | 'hill' | 'real'
/** How the church meets lower ground: on stone walls that go down to it, or on earth heaped up to the floor. */
export type Edge = 'walls' | 'earth'
/** The site, kept beside the design as the chapels are. Lengths are metres, and the floor of the church is always at 0. */
export interface LandDesign {
  form: Form
  /** From the top of the land to its foot. */
  height: number
  /** The way it falls, in degrees from north through east. */
  toward: number
  /** How far from the crossing the fall begins, and over what length it goes down. */
  from: number
  run: number
  /** Height of the waves in the ground. */
  rolling: number
  /** How high the floor of the church stands above the land at the crossing. */
  floor: number
  edge: Edge
  /** Level ground kept clear all round the church, where the land is dug away or heaped up. */
  apron: number
  /** What was raised and dug by hand, packed by `pack`. */
  moved: string
  /** Ground measured at a real place, used when the form is `real`. */
  real?: Real
}
export const LAND_DEFAULT: LandDesign = { form: 'level', height: 8, toward: 90, from: 30, run: 45, rolling: 0, floor: 0, edge: 'walls', apron: 4, moved: '' }
export const SPAN = { height: [1, 30, 0.5], from: [-60, 120, 1], run: [10, 150, 1], rolling: [0, 4, 0.1], floor: [-12, 12, 0.1], apron: [2, 20, 0.5] } as const
export const FORMS: Form[] = ['level', 'slope', 'bank', 'spur', 'hill', 'real']
/** True where there is nothing to shape, and the old level meadow will do. */
export const isLevel = (l: LandDesign) => l.form === 'level' && !l.rolling && !l.floor && !l.moved

/** Hand work is kept on a grid of 2 m about the crossing, in steps of 5 cm. */
export const CELL = 2, SIDE = 201, HALF = ((SIDE - 1) * CELL) / 2, MOST = 40
const STEP = 0.05, COUNT = SIDE * SIDE

/** Differences from one spot to the next, with runs of none written once, so that a mostly untouched site is a short word. */
export function pack(m: Float32Array): string {
  const out: number[] = [], put = (v: number) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7 } out.push(v) }
  let was = 0, still = 0, any = false
  const rest = () => { if (still) { put(0); put(still); still = 0 } }
  for (let i = 0; i < COUNT; i++) { const q = Math.round(m[i] / STEP), d = q - was; was = q; if (!d) { still++; continue } rest(); any = true; put(d > 0 ? d * 2 : -d * 2 - 1) }
  if (!any) return ''
  rest(); let s = ''; for (const b of out) s += String.fromCharCode(b)
  return btoa(s)
}
/** Null where the word is not one that `pack` wrote. */
export function unpack(word: string): Float32Array | null {
  const m = new Float32Array(COUNT); if (!word) return m
  let s: string; try { s = atob(word) } catch { return null }
  let at = 0, i = 0, q = 0
  const take = () => { let v = 0, k = 0, b = 128; while (b & 128) { if (at >= s.length || k > 21) return -1; b = s.charCodeAt(at++); v |= (b & 127) << k; k += 7 } return v }
  while (at < s.length) {
    const v = take(); if (v < 0) return null
    const n = v ? 1 : take(); if (n < 1 || i + n > COUNT) return null
    if (v) q += v & 1 ? -((v + 1) >> 1) : v >> 1
    if (Math.abs(q * STEP) > MOST + 1) return null
    m.fill(q * STEP, i, i + n); i += n
  }
  return i === COUNT ? m : null
}

/** Reads a site from anywhere, falling back to the default for whatever makes no sense. */
export function readLand(x: unknown): LandDesign {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...LAND_DEFAULT }
  for (const k of Object.keys(SPAN) as (keyof typeof SPAN)[]) { const v = src[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(SPAN[k][1], Math.max(SPAN[k][0], v)) }
  if (typeof src.toward === 'number' && Number.isFinite(src.toward)) out.toward = ((src.toward % 360) + 360) % 360
  out.form = FORMS.find(f => f === src.form) ?? 'level'; if (src.edge === 'earth') out.edge = 'earth'
  if (typeof src.moved === 'string' && src.moved.length < 250000 && unpack(src.moved)) out.moved = src.moved
  const real = readReal(src.real); if (real) out.real = real; else if (out.form === 'real') out.form = 'level'
  return out
}
