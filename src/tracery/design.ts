import type { P2 } from '../build/mesh'
import { USUAL } from './relief'

/** How the edges of the bars are worked: square, cut slantwise, hollowed, or rounded to a roll. */
export type Edge = 'plain' | 'splay' | 'hollow' | 'roll'
export const EDGES: readonly Edge[] = ['plain', 'splay', 'hollow', 'roll']
/** One move of the compass or the rule, drawn once and repeated round the wheel. The rim has a radius of 1, its middle is the origin and y points up. */
export type Stroke =
  | { kind: 'circle'; c: P2; r: number; light?: boolean; /** How far its bar stands forward, from -1 to 1. Left out, it takes its usual place. */ rise?: number }
  /** `bend` is the height of the curve over the half of its chord, to the left of a to b: 0 is a straight line, 1 half a circle. `flow` turns it over halfway, which makes an ogee. */
  | { kind: 'curve'; a: P2; b: P2; bend: number; flow?: boolean; light?: boolean; rise?: number }
/** How an opening is cusped: `auto`, or that many foils, where 0 is plain. */
export type Foils = 'auto' | number
export interface Tracery {
  /** How often everything is repeated. */
  n: number
  /** Repeated as in a mirror, or only turned, so that the wheel whirls. */
  way: 'mirror' | 'whirl'
  /** Billings' one diagram: equal circles in contact, held by the rim. */
  ring: boolean
  /** A circle in the middle that touches the ring. */
  eye: boolean
  strokes: Stroke[]
  /** Points on lines that are rubbed out from one crossing to the next. */
  rubbed: P2[]
  /** Openings with a cusping of their own, each named by a point within it. */
  own: { at: P2; foils: Foils }[]
  foils: Foils
  /** How far the cusps reach in, 0 to 1. */
  depth: number
  /** Width of the bars beside the usual. */
  bar: number
  /** How deep the stone is carved: 0 is flat, and 1 sets the bars far before one another. */
  relief: number
  edge: Edge
  /** Where the rim, the ring and the circle in the middle stand, if not in their usual place. */
  stand: { rim?: number; ring?: number; eye?: number }
}
export const PLAIN: Tracery = { n: 6, way: 'mirror', ring: true, eye: true, strokes: [], rubbed: [], own: [], foils: 'auto', depth: 0.6, bar: 1, relief: 0.6, edge: 'hollow', stand: {} }
export const MOST = { strokes: 24, rubbed: 60, own: 60, n: 24 } as const

const num = (v: unknown, a: number, b: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or)
const round = (v: number) => Math.round(v * 1e5) / 1e5
const point = (v: unknown): P2 | null => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [round(num(v[0], -2, 2, 0)), round(num(v[1], -2, 2, 0))] : null)
const foilsOf = (v: unknown): Foils => (typeof v === 'number' && Number.isFinite(v) ? Math.round(num(v, 0, 16, 0)) : 'auto')
const riseOf = (v: unknown): { rise?: number } => (typeof v === 'number' && Number.isFinite(v) ? { rise: round(num(v, -1, 1, 0)) } : {})
const list = (v: unknown, most: number): Record<string, unknown>[] => (Array.isArray(v) ? v.slice(0, most).filter(x => x && typeof x === 'object') : [])

/** Reads a wheel from a saved design. Anything damaged is dropped, and an empty string means the usual wheel of petals. */
export function readTracery(s: string): Tracery | null {
  if (!s) return null
  let x: Record<string, unknown>; try { x = JSON.parse(s.slice(0, 60000)) } catch { return null }
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  return {
    n: Math.round(num(x.n, 3, MOST.n, 6)), way: x.way === 'whirl' ? 'whirl' : 'mirror', ring: x.ring !== false, eye: x.eye === true,
    strokes: list(x.strokes, MOST.strokes).flatMap((k): Stroke[] => {
      const light = { ...(k.light === true ? { light: true } : {}), ...riseOf(k.rise) }
      if (k.kind === 'circle') { const c = point(k.c); return c ? [{ kind: 'circle', c, r: round(num(k.r, 0.02, 2, 0.2)), ...light }] : [] }
      const a = point(k.a), b = point(k.b); return k.kind === 'curve' && a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.01 ? [{ kind: 'curve', a, b, bend: round(num(k.bend, -3, 3, 0)), ...(k.flow === true ? { flow: true } : {}), ...light }] : []
    }),
    rubbed: (Array.isArray(x.rubbed) ? x.rubbed.slice(0, MOST.rubbed) : []).flatMap(p => { const q = point(p); return q ? [q] : [] }),
    own: list(x.own, MOST.own).flatMap(o => { const at = point(o.at); return at ? [{ at, foils: foilsOf(o.foils) }] : [] }),
    foils: foilsOf(x.foils), depth: round(num(x.depth, 0, 1, 0.6)), bar: round(num(x.bar, 0.3, 2, 1)),
    relief: round(num(x.relief, 0, 1, PLAIN.relief)), edge: EDGES.includes(x.edge as Edge) ? (x.edge as Edge) : PLAIN.edge,
    stand: Object.fromEntries((['rim', 'ring', 'eye'] as const).flatMap(k => { const r = riseOf((x.stand as Record<string, unknown> | null | undefined)?.[k]).rise; return r === undefined ? [] : [[k, r]] })),
  }
}
export const writeTracery = (t: Tracery | null) => (t ? JSON.stringify(readTracery(JSON.stringify(t))) : '')

/** The ring of n equal circles in contact: how far out their middles lie, and their radius. */
export const ringOf = (n: number) => { const s = Math.sin(Math.PI / n), q = s / (1 + s); return { d: 1 - q, q } }
/** Every line of the diagram, before it is repeated. */
export function linesOf(t: Tracery): Stroke[] {
  const { d, q } = ringOf(t.n), eye = d - q
  const round = (y: number, r: number, rise: number): Stroke => ({ kind: 'circle', c: [0, y], r, rise })
  return [...(t.ring ? [round(d, q, t.stand.ring ?? USUAL.ring)] : []), ...(t.eye && eye > 0.03 ? [round(0, eye, t.stand.eye ?? USUAL.eye)] : []), ...t.strokes]
}

/** The same design on another number of circles. Each thing keeps its place between the middle, the ring and the rim. */
export function recount(t: Tracery, n: number): Tracery {
  const knots = (k: number) => { const { d, q } = ringOf(k); return [0, d - q, d * Math.cos(Math.PI / k), d, 1] }, A = knots(t.n), B = knots(n)
  const reach = (r: number): number => { if (r >= 1) return r; const i = Math.max(0, A.findLastIndex(k => r >= k)); return A[i + 1] - A[i] < 1e-9 ? B[i] : B[i] + ((r - A[i]) * (B[i + 1] - B[i])) / (A[i + 1] - A[i]) }
  const move = ([x, y]: P2): P2 => { const a = (Math.atan2(x, y) * t.n) / n, r = reach(Math.hypot(x, y)); return [Math.sin(a) * r, Math.cos(a) * r] }
  return {
    ...t, n, rubbed: t.rubbed.map(move), own: t.own.map(o => ({ ...o, at: move(o.at) })),
    strokes: t.strokes.map(s => {
      if (s.kind === 'curve') return { ...s, a: move(s.a), b: move(s.b) }
      const r = Math.hypot(...s.c); if (r < 1e-3) return { ...s, r: reach(s.r) }
      const out = reach(r + s.r), low = r > s.r ? reach(r - s.r) : 2 * reach(r) - out, a = (Math.atan2(s.c[0], s.c[1]) * t.n) / n, mid = (out + low) / 2
      return { ...s, r: Math.max(0.02, (out - low) / 2), c: [Math.sin(a) * mid, Math.cos(a) * mid] as P2 }
    }),
  }
}
