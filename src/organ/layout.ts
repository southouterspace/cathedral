import { ends } from '../build/front'
import type { BayDesign } from '../model/params'
import { lay, type Plan } from '../model/plan'
import type { OrganDesign } from './design'
import { furnish } from './inside'
import { normal, pipe, reckon } from './pipes'
import type { Stop } from './stops'

/** One pipe standing in the front: where its middle is, from the middle of the case, and what it measures. */
export interface FrontPipe { x: number; z: number; r: number; foot: number; body: number; semis: number }
/** A tower or a flat. `x` is its middle, `sill` where its pipes stand, and `top` the underside of its cornice. */
export interface Field { kind: 'tower' | 'flat'; x: number; width: number; bulge: number; sill: number; top: number; pipes: FrontPipe[]; role: 'outer' | 'inner' | 'middle' | 'flat' }
export interface CaseLayout {
  fields: Field[]; width: number; depth: number
  /** The lower case, from the gallery to where the pipes stand. */
  impost: number
  /** Top of the highest cornice, and of what crowns it. */
  height: number; crowned: number
  waist: number
}
/** The organ in its church. Lengths are metres. The case is drawn facing +z about its own middle, and `turn` and `at` set it down. */
export interface OrganLayout {
  main: CaseLayout; back: CaseLayout | null
  at: { x: number; y: number; z: number }; turn: number
  /** Room there is: across, and up to the vault. */
  room: { wide: number; high: number; deep: number }
  gallery: { x0: number; x1: number; deep: number; under: number; thick: number } | null
  /** The west rose, in the frame of the case: its middle above the gallery floor, and its radius. */
  rose: { y: number; r: number } | null
  /** Where the sound comes from, in the church. */
  spot: { x: number; y: number; z: number }
}

const FRONT: Stop = { id: 'front', kind: 'principal', name: 'Front', feet: 8 }
/** How high each tower stands beside the tallest. */
const HEIGHTS: Record<3 | 5 | 7, Record<'high' | 'low', number[]>> = {
  3: { high: [0.72, 1, 0.72], low: [1, 0.66, 1] }, 5: { high: [0.86, 0.62, 1, 0.62, 0.86], low: [1, 0.72, 0.5, 0.72, 1] }, 7: { high: [0.9, 0.62, 0.76, 1, 0.76, 0.62, 0.9], low: [1, 0.8, 0.62, 0.45, 0.62, 0.8, 1] },
}
/** A pipe of the front, `semis` above the longest. Front pipes are cut to a pleasing length at the back, so here they stand at their speaking length. */
function standing(feet: number, semis: number, a: number, scale: number) {
  const p = pipe({ ...FRONT, scale }, (65.41 * (a / 440) * 8 * 2 ** (semis / 12)) / feet, 75)
  return { r: p.width / 2, foot: Math.max(0.16, p.foot * 0.9), body: p.length }
}

/** Draws out a front: towers with five pipes round a bow, and flats between whose pipes run down towards one side. */
export function frontOf(o: Pick<OrganDesign, 'a'> & { case: Pick<OrganDesign['case'], 'towers' | 'middle' | 'front' | 'crown'> }, depth: number, k = 1, fill = 0, stand?: number): CaseLayout {
  // Flats of more and more pipes widen the front until it fills its place.
  if (fill) { let best = frontAt(o, depth, k, 5, stand); for (let m = 6; m <= 17; m++) { const c = frontAt(o, depth, k, m, stand); if (c.width > fill) break; best = c } return best }
  return frontAt(o, depth, k, 7, stand)
}
function frontAt(o: Parameters<typeof frontOf>[0], depth: number, k: number, m: number, stand?: number): CaseLayout {
  const { towers, middle, front } = o.case, feet = front * k, hs = HEIGHTS[towers][middle], scale = -2 - Math.max(0, Math.log2(feet / 8)) * 1.5
  const impost = stand ?? (k < 1 ? 0.75 : Math.min(4.6, 2.55 + feet * 0.05)), fields: Field[] = []; let x = 0
  hs.forEach((h, i) => {
    const mid = i === (towers - 1) / 2, start = Math.max(0, Math.round(-12 * Math.log2(h))), n = 5
    const set = Array.from({ length: n }, (_, q) => ({ semis: start + Math.abs(q - 2) * 2 + (q > 2 ? 1 : 0), ...standing(feet, start + Math.abs(q - 2) * 2 + (q > 2 ? 1 : 0), o.a, scale) }))
    const around = set.reduce((t, p) => t + p.r * 2.16, 0), bow = around / (Math.PI * 0.72), width = 2 * bow * Math.sin(Math.PI * 0.36) + set[0].r * 1.3, sill = impost + (k < 1 ? 0.12 : 0.28)
    let a = -Math.PI * 0.36; const pipes = set.map(p => { const da = (p.r * 2.16) / bow; a += da / 2; const at = { x: x + width / 2 + Math.sin(a) * bow, z: Math.cos(a) * bow - bow * Math.cos(Math.PI * 0.36) }; a += da / 2; return { ...at, r: p.r, foot: p.foot, body: p.body, semis: p.semis } })
    fields.push({ kind: 'tower', x: x + width / 2, width, bulge: bow * (1 - Math.cos(Math.PI * 0.36)), sill, top: sill + set[2].foot + set[2].body + 0.1, pipes, role: mid ? 'middle' : i === 0 || i === towers - 1 ? 'outer' : 'inner' })
    x += width
    if (i === towers - 1) return
    // The flat is as high as the lower of its towers allows, and its pipes fall away from the higher one.
    const next = hs[i + 1], low = Math.min(h, next) * 0.8, down = h >= next ? 1 : -1, first = Math.round(-12 * Math.log2(low))
    const row = Array.from({ length: m }, (_, q) => standing(feet, first + q, o.a, scale)).map((p, q) => ({ ...p, semis: first + q })); if (down < 0) row.reverse()
    const wide = row.reduce((t, p) => t + p.r * 2.1, 0) + 0.1; let at = x + 0.05
    const flat = row.map(p => { at += p.r * 1.05; const q = { x: at, z: -0.02, r: p.r, foot: p.foot, body: p.body, semis: p.semis }; at += p.r * 1.05; return q }), big = row[down > 0 ? 0 : m - 1]
    fields.push({ kind: 'flat', x: x + wide / 2, width: wide, bulge: 0, sill: impost + (k < 1 ? 0.1 : 0.22), top: impost + 0.22 + big.foot + big.body + 0.12, pipes: flat, role: 'flat' }); x += wide
  })
  for (const f of fields) { f.x -= x / 2; for (const p of f.pipes) p.x -= x / 2 }
  const height = Math.max(...fields.map(f => f.top)) + 0.35
  return { fields, width: x, depth, impost, height, crowned: height + (k < 1 ? 0.5 : o.case.crown === 'pediment' ? 1.55 : 0.7 + feet * 0.07), waist: x * (k < 1 ? 0.78 : 0.84) }
}

export function layoutOrgan(o: OrganDesign, d: BayDesign, l: Plan = lay(d)): OrganLayout {
  const g = l.g, most = Math.max(1, ...o.divisions.filter(q => q.id !== 'pedal').map(q => q.stops.reduce((t, s) => t + (s.kind === 'blockwerk' ? 8 : (s.ranks ?? 1) > 2 ? 1.6 : 1), 0)))
  // Every stop needs a hand's breadth or two on the wind chest, behind the front.
  const hall = 2 * (g.a - g.D * 0.42), space = o.place === 'west' ? hall * 0.84 : o.place === 'nest' ? g.L - g.D * 0.7 : g.L - g.D * 0.95
  const main = frontOf(o, Math.min(4.5, 0.8 + most * 0.13 + normal(-12 * Math.log2(o.case.front / 8)) * 1.2), 1, o.place === 'west' ? space : space * 0.94, o.place === 'nest' ? 1.15 : undefined)
  if (o.place === 'west') {
    // The case is as deep as its chests ask, or as its maker says.
    main.depth = o.case.deep ?? Math.min(g.L * 1.6 - 2.6, Math.max(main.depth, furnish(o, main, o.case.back).deep))
    const e = ends(d, l, 'west'), wide = hall, under = Math.min(e.lintel + 1.1, g.arcadeTop * 0.62), thick = 0.55, y = under + thick, back = o.case.back ? frontOf({ a: o.a, case: { ...o.case, towers: 3, front: Math.min(o.case.front, 16) } }, 1.1, 0.5, hall * 0.36) : null
    const deep = Math.min(g.L * 1.6, Math.max(g.L * 0.72, main.depth + 0.7 + 2.3 + (back ? 0.2 : 0))), z = l.west - 0.6 - main.depth
    return { main, back, at: { x: 0, y, z }, turn: Math.PI, room: { wide, high: g.H - 0.6 - y, deep: g.L * 1.6 - 2.6 }, gallery: { x0: -wide / 2, x1: wide / 2, deep, under, thick }, rose: { y: e.cy - y, r: e.R }, spot: { x: 0, y: y + main.impost + main.height * 0.3, z } }
  }
  if (o.place === 'nest') {
    const z = l.corner + g.L * (l.nave > 2 ? 1.5 : 0.5), y = Math.min(g.triTop + 0.4, g.arcadeTop + 2.2), x = -(g.a - g.tw * 0.5), shallow = { ...main, depth: o.case.deep ?? Math.min(main.depth, 1.5) }
    return { main: shallow, back: null, at: { x: x + shallow.depth + 0.12, y, z }, turn: Math.PI / 2, room: { wide: space, high: g.H - 1.2 - y, deep: 1.7 }, gallery: null, rose: null, spot: { x: x + 1, y: y + main.impost + 1, z } }
  }
  const z = -(l.corner + g.L * 0.5), y = Math.min(4.6, g.arcadeTop * 0.4), x = g.a, choir = l.choir > 0
  const deep = o.case.deep ?? Math.min(main.depth, 2.2)
  return { main: { ...main, depth: deep }, back: null, at: { x: x - 0.35, y, z: choir ? z : l.corner + g.L * 0.5 }, turn: -Math.PI / 2, room: { wide: space, high: g.H - 1.2 - y, deep: g.A * 0.6 }, gallery: { x0: -(g.L - g.D) / 2, x1: (g.L - g.D) / 2, deep: deep + 0.9, under: y - 0.4, thick: 0.4 }, rose: null, spot: { x, y: y + main.impost + 1, z: choir ? z : l.corner + g.L * 0.5 } }
}

/** Fits the front to the church: the longest pipes and the most towers that the place has room for, up to those asked for. */
export function settle(o: OrganDesign, d: BayDesign, l: Plan = lay(d)): OrganDesign {
  const at = (front: number, towers: 3 | 5 | 7) => ({ ...o, case: { ...o.case, front, towers } })
  for (const front of [32, 24, 20, 16, 12, 10, 8, 6, 5, 4]) for (const towers of [7, 5, 3] as const) {
    if (front > o.case.front || towers > o.case.towers) continue
    const t = at(front, towers), q = layoutOrgan(t, d, l); if (q.main.width <= q.room.wide && q.main.crowned <= q.room.high && q.main.width > q.room.wide * 0.4) return t
  }
  return at(4, 3)
}

/** How much of the rose is hidden from the floor of the nave, as a share. */
export function hidden(l: OrganLayout) {
  const { rose, main } = l; if (!rose) return 0
  // Someone at the crossing looks up past the case, so its top seems higher against the wall behind.
  let seen = 0, all = 0; const lift = 1.06
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = (i / 8) * rose.r, y = rose.y + (j / 8) * rose.r; if (Math.hypot(i, j) > 8) continue; all++; if (main.fields.some(f => Math.abs(x - f.x) < f.width / 2 && y < (f.top + 0.4) * lift)) seen++ }
  return seen / all
}
/** The weight of the whole organ, its case and its chests, in kilograms. */
export const weightOf = (o: OrganDesign, l: OrganLayout) => reckon(o).weight + l.main.width * l.main.height * 95 + l.main.depth * l.main.width * 160 + (l.back ? 900 : 0)

/** The room that the case takes up in the church. */
export function bulkOf(l: OrganLayout) {
  const c = Math.cos(l.turn), s = Math.sin(l.turn), w = l.main.width / 2, at = [[-w, 0], [w, 0], [-w, -l.main.depth], [w, -l.main.depth]].map(([x, z]) => [l.at.x + x * c + z * s, l.at.z - x * s + z * c]), xs = at.map(p => p[0]), zs = at.map(p => p[1])
  return { lo: [Math.min(...xs), l.at.y, Math.min(...zs)] as [number, number, number], hi: [Math.max(...xs), l.at.y + l.main.crowned, Math.max(...zs)] as [number, number, number] }
}
