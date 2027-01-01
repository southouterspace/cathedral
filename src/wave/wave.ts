import { m, type BayDesign, type Dims } from '../model/params'
import type { Plan } from '../model/plan'

/**
 * The outer walls of the aisles may run in waves between their buttresses. The wave has one size at the foot and another
 * at the top, and a straight line joins the two at every point along the wall, so the face is a ruled surface: a mason
 * sets it out with cords stretched from a curve on the ground to a curve on the scaffold. Only a bow in the uprights breaks that rule. See sources.md.
 */
export interface Edge { /** How far it swells, m, outwards where positive. */ size: number; /** Swells in one bay. */ count: number; /** How far its crests are slid along the wall, -0.9 to 0.9. */ slide: number; /** Brings the furthest point of the curve to exactly 1. */ gain: number }
export interface Wave {
  foot: Edge; top: Edge
  /** How far the uprights bow out at half their height, m. 0 keeps them straight. */
  bow: number
  /** From -1, narrow crests with broad flats between, to 1, broad crests. */
  broad: number
  /** From 0, where every swell goes the same way, to 1, where they go out and in by turns. */
  both: number
  bay: number
  /** Height of the wall's head. */
  high: number
  /** Length beside each pier line where the wall stays straight, so that buttress, shafts and ribs meet it as ever. */
  rest: number
  /** Where the aisle begins to follow the wall, and the wall's inner face, from the middle of the church. */
  x0: number; x1: number
  /** Laid out from the other end of the bay, so that the two sides and the two ends of the church mirror each other. */
  flip?: boolean
}
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
/** The curve of an edge before it is brought to size. `u` runs from 0 to 1 between the straight ends. The shader's copy is in view/materials.ts. */
function curve(w: Pick<Wave, 'broad' | 'both'>, e: Edge, u: number) {
  const { count: n } = e, k = u - (e.slide * Math.sin(Math.PI * u) ** 2) / Math.PI, a = Math.PI * 2 * n * k
  // Broad crests are pressed flat by a cubic, narrow ones are raised to a power.
  const form = (v: number) => (w.broad > 0 ? [0, 1].reduce(x => x + (w.broad / 2) * x * (1 - x * x), v) : v * Math.abs(v) ** (-2 * w.broad))
  const one = form((1 - Math.cos(a)) / 2), two = w.both ? form(Math.sin(a) * smooth(4 * n * k) * smooth(4 * n * (1 - k))) : 0
  return one * (1 - w.both) + two * w.both
}
const STEPS = 192, along = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
/** Null where the walls are straight. */
export function waveOf(d: BayDesign, g: Dims): Wave | null {
  if (!d.waveFoot && !d.waveTop && !d.waveBow) return null
  // Inwards the wall must leave room to walk, and outwards it may not pass its buttresses.
  const x0 = g.a + g.tw / 2, x1 = g.outer - g.outerWall / 2, most = Math.max(0.3, g.bd - 0.4), least = -0.3 * (x1 - x0), part = (v: number) => Math.min(1, Math.max(-1, v / 100))
  const form = { broad: part(d.waveBreadth), both: Math.max(0, part(d.waveBoth)) }
  const edge = (size: number, count: number, slide: number): Edge => {
    const e: Edge = { size: m(size), count: Math.max(1, Math.round(count)), slide: part(slide) * 0.9, gain: 1 }, ys = along.map(u => curve(form, e, u)), hi = Math.max(...ys), lo = Math.min(...ys)
    e.gain = 1 / Math.max(hi, -lo, 1e-6)
    const out = Math.max(0, e.size > 0 ? hi : -lo) * e.gain, back = Math.max(0, e.size > 0 ? -lo : hi) * e.gain, room = Math.min(out > 1e-6 ? most / out : Infinity, back > 1e-6 ? -least / back : Infinity)
    e.size = Math.sign(e.size) * Math.min(Math.abs(e.size), room)
    return e
  }
  const w: Wave = { ...form, foot: edge(d.waveFoot, d.waveCount, d.waveSlideFoot), top: edge(d.waveTop, d.waveCountTop, d.waveSlideTop), bow: m(d.waveBow), bay: g.L, high: g.arcadeTop + 0.6, rest: Math.min(Math.max(0, m(d.waveRest)), g.L * 0.35), x0, x1 }
  // A bow is taken back until no part of the wall leaves that room.
  const fits = () => along.every((_, i) => i % 4 || [0.25, 0.5, 0.75].every(h => { const s = swell(w, w.high * h, (i / STEPS - 0.5) * w.bay); return s <= most + 1e-9 && s >= least - 1e-9 }))
  for (let i = 0; i < 24 && w.bow && !fits(); i++) w.bow = i < 23 ? w.bow * 0.8 : 0
  return w
}
/** Whether the wave looks different from the other end of the bay. */
export const lopsided = (w: Wave | null) => !!w && (w.both > 0 || (!!w.foot.slide && !!(w.foot.size || w.bow)) || (!!w.top.slide && !!(w.top.size || w.bow)))
/** How much of an edge is felt at a place along the bay, from 0 at its piers to 1 on a crest. `z` is measured from the middle of the bay. */
export const shareAt = (w: Wave, e: Edge, z: number) => e.gain * curve(w, e, Math.min(1, Math.max(0, ((w.flip ? -z : z) + w.bay / 2 - w.rest) / (w.bay - 2 * w.rest))))
/** How far the wall is moved outwards at a height and a place along the bay: a straight line from the curve of the foot to that of the top, and the bow upon it. */
export function swell(w: Wave, y: number, z: number) {
  const h = Math.min(1, Math.max(0, y / w.high)), a = shareAt(w, w.foot, z), b = shareAt(w, w.top, z)
  return w.foot.size * a * (1 - h) + w.top.size * b * h + 4 * h * (1 - h) * w.bow * (a * (1 - h) + b * h)
}
/** How much of that reaches a point between the arcade and the wall: the vault and the roof stretch to meet it. */
const reach = (w: Wave, x: number) => smooth((x - w.x0) / (w.x1 - w.x0))
/** Where a point of the straight aisle comes to lie. */
export const bentX = (w: Wave, x: number, y: number, z: number) => x + swell(w, y, z) * reach(w, x)
/** The same, with the way a face there then looks. */
export function bend(w: Wave, x: number, y: number, z: number, n: [number, number, number]): number {
  const s = swell(w, y, z), r = reach(w, x), t = (x - w.x0) / (w.x1 - w.x0), e = 1e-4
  const fx = t > 0 && t < 1 ? (s * 6 * t * (1 - t)) / (w.x1 - w.x0) : 0, fy = r && y > 0 && y < w.high ? (r * (swell(w, y + e, z) - swell(w, y - e, z))) / (2 * e) : 0, fz = r ? (r * (swell(w, y, z + e) - swell(w, y, z - e))) / (2 * e) : 0
  const a = n[0] / (1 + fx), b = n[1] - fy * a, c = n[2] - fz * a, l = Math.hypot(a, b, c) || 1
  n[0] = a / l; n[1] = b / l; n[2] = c / l
  return x + s * r
}
/** The steepest run of the wall along the church, its sharpest bend, and how fast the run changes from foot to top. */
export function strain(w: Wave) {
  const e = (w.bay - 2 * w.rest) / STEPS, at = (h: number) => along.map((_, i) => swell(w, w.high * h, -w.bay / 2 + w.rest + i * e)), rows = [0, 0.25, 0.5, 0.75, 1].map(at); let run = 0, turn = 0, twist = 0
  for (const r of rows) for (let i = 1; i < STEPS; i++) { run = Math.max(run, Math.abs(r[i + 1] - r[i - 1]) / (2 * e)); turn = Math.max(turn, Math.abs(r[i + 1] - 2 * r[i] + r[i - 1]) / e ** 2) }
  for (let k = 1; k < rows.length; k++) for (let i = 1; i <= STEPS; i++) twist = Math.max(twist, Math.abs(rows[k][i] - rows[k][i - 1] - rows[k - 1][i] + rows[k - 1][i - 1]) / e / (w.high / 4))
  return { run, turn, twist }
}
/** The least that the wall is moved over a patch of it, so that something flat set there is never buried in the stone. */
export function leastSwell(w: Wave, half: number, y0: number, y1: number, z = 0) {
  let least = Infinity
  for (const y of w.bow ? [y0, (y0 + y1) / 2, y1] : [y0, y1]) for (let i = -4; i <= 4; i++) least = Math.min(least, swell(w, y, z + (i / 4) * half))
  return least
}
/** Whether the bay that stands here is laid out from its other end. In a church every bay runs outwards from the crossing; bays that stand alone all run west. */
export const mirrored = (p: { x: number; z: number; turn: number }, church: boolean) => (church ? Math.sin(p.turn) * p.x + Math.cos(p.turn) * p.z : Math.cos(p.turn)) < -1e-6

/** How many bays of an arm have waved walls. Under the west towers, and where a stair stands in the corner of an arm, the wall stays straight. */
export const wavedBays = (d: BayDesign, l: Plan) => ({ nave: l.nave - 1, choir: l.choir, transept: l.transept - (d.heights ? 1 : 0) })
/** Whether the aisle bay whose middle stands here keeps a straight wall. */
export function keepsStraight(d: BayDesign, l: Plan, x: number, z: number) {
  const n = wavedBays(d, l), i = Math.round((Math.max(Math.abs(x), Math.abs(z)) - l.corner) / l.g.L - 0.5)
  return i >= (x ? n.transept : z > 0 ? n.nave : n.choir)
}
