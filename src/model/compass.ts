import type { Guide } from './figure'

/** Circles, squares and triangles that the user has drawn over the building, in metres on one of its sheets. */
export type Kind = 'circle' | 'square' | 'triangle'
export type Paper = 'section' | 'elevation' | 'plan'
/** `r` is the radius of a circle, half the side of a square, or the radius of the circle around a triangle. */
export interface Drawn { k: Kind; s: Paper; x: number; y: number; r: number }
export const KINDS: { id: Kind; name: string }[] = [{ id: 'circle', name: 'Circle' }, { id: 'square', name: 'Square' }, { id: 'triangle', name: 'Triangle' }]
const PAPERS: Paper[] = ['section', 'elevation', 'plan'], R3 = Math.sqrt(3) / 2
type P2 = [number, number]

export function readDrawn(text: string): Drawn[] {
  try {
    const all = JSON.parse(text || '[]') as unknown
    return (Array.isArray(all) ? all : []).slice(0, 60).flatMap((d): Drawn[] => {
      const ok = d && KINDS.some(k => k.id === d.k) && PAPERS.includes(d.s) && [d.x, d.y, d.r].every((v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 2000) && d.r > 0.05
      return ok ? [{ k: d.k, s: d.s, x: d.x, y: d.y, r: d.r }] : []
    })
  } catch { return [] }
}
const tidy = (v: number) => Math.round(v * 1e4) / 1e4
export const writeDrawn = (all: Drawn[]) => (all.length ? JSON.stringify(all.map(d => ({ ...d, x: tidy(d.x), y: tidy(d.y), r: tidy(d.r) }))) : '')

export const corners = (d: Drawn): P2[] => d.k === 'square' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [d.x + a * d.r, d.y + b * d.r]) : d.k === 'triangle' ? [[d.x - R3 * d.r, d.y - d.r / 2], [d.x + R3 * d.r, d.y - d.r / 2], [d.x, d.y + d.r]] : []
export const outline = (d: Drawn, n = 96): P2[] => {
  const c = d.k === 'circle' ? Array.from({ length: n }, (_, i): P2 => [d.x + Math.cos((i / n) * 2 * Math.PI) * d.r, d.y + Math.sin((i / n) * 2 * Math.PI) * d.r]) : corners(d)
  return [...c, c[0]]
}
/** Where two circles cross, as in the vesica that so many plans grow from. */
export function crossings(a: Drawn, b: Drawn): P2[] {
  if (a.k !== 'circle' || b.k !== 'circle') return []
  const dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy); if (D < 1e-6 || D > a.r + b.r || D < Math.abs(a.r - b.r)) return []
  const t = (a.r ** 2 - b.r ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a.r ** 2 - t * t)), mx = a.x + (dx / D) * t, my = a.y + (dy / D) * t
  return [[mx - (dy / D) * h, my + (dx / D) * h], [mx + (dy / D) * h, my - (dx / D) * h]]
}
/** The points of a drawing that something else may be set on. */
export function points(all: Drawn[]): { at: P2; label: string }[] {
  return all.flatMap((d, i) => {
    const name = `the ${d.k}`
    return [{ at: [d.x, d.y] as P2, label: `the middle of ${name}` }, ...corners(d).map(at => ({ at, label: `a corner of ${name}` })),
      ...(d.k === 'circle' ? ([[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]).map(([a, b]) => ({ at: [d.x + a * d.r, d.y + b * d.r] as P2, label: `the edge of ${name}` })) : []),
      ...all.slice(0, i).flatMap(e => crossings(e, d)).map(at => ({ at, label: 'where the circles cross' }))]
  })
}
/** Every line of the building may be set on what has been drawn. The user's own figure comes before the usual proportions. */
export function withDrawn(list: Guide[], text: string, s: Paper): Guide[] {
  const all = points(readDrawn(text).filter(d => d.s === s)); if (!all.length) return list
  return list.map(g => {
    const mine = all.map(p => ({ at: g.axis === 'x' ? Math.abs(p.at[0]) : g.axis === 'z' ? Math.abs(p.at[1]) : p.at[1], label: `on ${p.label}`.replace('on where', 'where') })).filter(p => p.at > 0.2 && (s !== 'elevation' || g.axis === 'y'))
    return { ...g, snaps: [...mine, ...g.snaps] }
  })
}

/** Sets a drawing on the lines and points around it. `near` is how close, in metres, counts as on it. */
export function settle(k: Kind, s: Paper, from: P2, to: P2, xs: number[], ys: number[], all: Drawn[], near: number): Drawn {
  const set = (v: number, list: number[]) => list.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), Infinity), on = (v: number, list: number[]) => { const x = set(v, list); return Math.abs(x - v) < near ? x : v }
  const marks = points(all.filter(d => d.s === s)).map(p => p.at), spot = marks.find(p => Math.hypot(p[0] - from[0], p[1] - from[1]) < near * 1.4)
  const [x, y] = spot ?? [on(from[0], xs), on(from[1], ys)], dx = to[0] - x, dy = to[1] - y, reach = k === 'square' ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.hypot(dx, dy)
  const across = xs.map(v => Math.abs(v - x)), up = ys.map(v => v - y)
  const fits = k === 'triangle' ? [...up.filter(v => v > 0), ...up.filter(v => v < 0).map(v => -2 * v), ...across.map(v => v / R3)] : [...across, ...up.map(Math.abs)]
  if (k !== 'square') fits.push(...marks.map(p => Math.hypot(p[0] - x, p[1] - y)))
  return { k, s, x, y, r: on(reach, fits.filter(v => v > near)) }
}
