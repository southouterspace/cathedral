import type { BayDesign } from '../model/params'
import { piers, type Plan } from '../model/plan'
import { seat } from '../seating/layout'
import { stallsOf } from '../seating/stalls'
import type { SanctuaryDesign } from './design'
import { platformOf, type Platform } from './place'

/** Everything that stands in the sanctuary, by name, so that a picture and a finding can speak of the same thing. */
export type ThingId = 'altar' | 'steps' | 'shrine' | 'tower' | 'credence' | 'piscina' | 'ambo' | 'ambo2' | 'people' | 'people2' | 'standards' | 'over' | 'rail' | 'veil'
/** What takes up floor: its middle, and half its width across the church and along it. */
export interface Thing { id: ThingId; name: string; x: number; z: number; hx: number; hz: number; /** What it runs into, in words. */ meets: string[] }
export interface Sanctuary {
  place: Platform
  /** How far the choir is raised over a hall crypt. */
  up: number
  /** Top of the table over the floor of the choir. */
  table: number
  /** The line between the choir and the sanctuary, and half its length. */
  edge: number; span: number
  things: Thing[]
  /** Level floor between the lowest step and the choir, for the ministers. */
  floor: number
  /** The least way round the altar at the back, and what is beside it. */
  round: number
  /** Posts that carry the curtains, or the pillars of the canopy. */
  posts: [x: number, z: number][]
}

/** The people's altar: an ordinary table, on one step. */
export const PEOPLE = { half: 0.9, deep: 0.4, step: 0.16, high: 1 }
export const SHRINE = { half: 0.95, deep: 0.5, high: 2.15 }
export const TOWER = 0.55, AMBO = { half: 0.62, high: 0.72 }, CREDENCE = { hx: 0.255, hz: 0.51, high: 0.91 }

/** Level floor that is wanted before the steps, to stand in a line and turn, and more where somebody reads there. Our own measures. */
export const LINE = 2, READS = 2.6
export const wants = (s: SanctuaryDesign) => (s.ambo === 'none' ? LINE : READS)
/** How far forward the altar can stand in this church and leave the floor that is wanted before it. */
export const forwardFor = (s: SanctuaryDesign, q: Sanctuary) => Math.max(0, Math.min(s.forward, Math.floor((s.forward - (wants(s) - q.floor)) * 10 + 1e-6) / 10))
/** A scheme drawn back as far as this church needs. */
export function suited(s: SanctuaryDesign, d: BayDesign, l: Plan): SanctuaryDesign { const forward = forwardFor(s, arrange(s, d, l)); return forward === s.forward ? s : { ...s, forward } }

/** Columns that carry the front of an altar, as places across it. */
export const legsOf = (s: SanctuaryDesign) => Array.from({ length: s.columns }, (_, i) => -s.wide / 2 + 0.2 + (i * (s.wide - 0.4)) / (s.columns - 1))

/** Sets everything in its place, and says what runs into what. */
export function arrange(s: SanctuaryDesign, given: BayDesign, l: Plan): Sanctuary {
  const d: BayDesign = given.sanctuary === s ? given : { ...given, sanctuary: s }, g = l.g, R = g.D * 0.75, p = platformOf(d, l.east, g.a), stalls = stallsOf(d, l), up = l.crypt?.kind === 'hall' ? l.crypt.raise : 0
  const first = stalls ? -stalls.to : Math.min(-g.a - 1.2, l.crypt?.kind === 'hall' ? l.crypt.front : 0), edge = stalls ? first - 0.45 : Math.min(first, p.foot.z1 + 3.2), span = g.a - R - 0.1
  const things: Thing[] = [], add = (id: ThingId, name: string, x: number, z: number, hx: number, hz: number) => things.push({ id, name, x, z, hx, hz, meets: [] })
  add('steps', 'The altar and its steps', 0, (p.foot.z0 + p.foot.z1) / 2, p.foot.half, (p.foot.z1 - p.foot.z0) / 2)
  // The shrine stands behind the altar with a way between them, looking over it to the west.
  const behind = p.foot.z0 - 1.05 - SHRINE.deep
  if (s.relics === 'raised') add('shrine', 'The shrine', 0, behind, SHRINE.half, SHRINE.deep)
  if (s.sacrament === 'tower') add('tower', 'The tower for the Sacrament', -(g.a - R - TOWER - 0.12), -l.east + 0.1, TOWER, TOWER)
  // North is the side of the Gospel, and south that of the Epistle.
  if (s.credence === 'yes') add('credence', 'The credence', g.a - R - CREDENCE.hx - 0.1, -l.east + 0.95, CREDENCE.hx, CREDENCE.hz)
  if (s.piscina === 'yes') add('piscina', 'The basin', g.a - R - 0.16, -l.east, 0.24, 0.24)
  if (s.ambo !== 'none') { const z = (p.foot.z1 + edge) / 2, x = Math.max(p.foot.half * 0.72, 2.3); add('ambo', 'The ambo', -x, z, AMBO.half, AMBO.half + 0.45); if (s.ambo === 'two') add('ambo2', 'The ambo of the Epistle', x, z, AMBO.half, AMBO.half + 0.45) }
  if (s.people === 'yes') {
    const zR = -g.a - 0.1, wide = ((g.a - g.D * 0.45) / 7) * 3
    // Before a stone screen an altar stands on each side of the door. Before an open one it stands in the middle, with room to pass.
    if (d.choirScreen === 'screen') { add('people', 'The people’s altar, south', wide, zR + 1.75, PEOPLE.half, 1.05); add('people2', 'The people’s altar, north', -wide, zR + 1.75, PEOPLE.half, 1.05) }
    else add('people', 'The people’s altar', 0, zR + 3.2, PEOPLE.half + 0.5, 1.5)
  }
  const back = p.z - s.deep / 2, front = p.z + s.deep / 2, px = s.wide / 2 + 0.34, posts: [number, number][] = s.over === 'curtains' ? [px, -px].flatMap(x => [[x, back - 0.05], [x, front + Math.min(0.45, s.before * 0.35)]] as [number, number][]) : s.over === 'ciborium' ? [1, -1].flatMap(k => [[k * (p.half - 0.26), p.z0 + 0.26], [k * (p.half - 0.26), p.z1 - 0.26]] as [number, number][]) : []

  // ---- What runs into what
  const box = (t: Thing) => [t.x - t.hx, t.x + t.hx, t.z - t.hz, t.z + t.hz], laps = (t: Thing, q: number[]) => { const b = box(t); return b[0] < q[1] - 0.02 && b[1] > q[0] + 0.02 && b[2] < q[3] - 0.02 && b[3] > q[2] + 0.02 }, near = (t: Thing, x: number, z: number) => { const b = box(t); return Math.hypot(x - Math.max(b[0], Math.min(b[1], x)), z - Math.max(b[2], Math.min(b[3], z))) }
  const sat = d.seating ? seat({ ...d.seating, people: 'open', aisles: 'no', arms: 'no', crossing: 'no', ledge: 'no' }, d, l) : null, fixed: [string, number[]][] = []
  if (stalls) for (const k of [1, -1]) { const a = k * (stalls.back - 1.95), b = k * (stalls.back + 0.06); fixed.push(['the choir stalls', [Math.min(a, b), Math.max(a, b), -stalls.to, -stalls.from]]) }
  if (sat && d.seating!.sedilia === 'yes' && sat.sedilia.fits) fixed.push(['the seats of the ministers', [sat.sedilia.x - 0.97, sat.sedilia.x, sat.sedilia.z - 1.32, sat.sedilia.z + 1.32]])
  if (sat && d.seating!.throne === 'yes' && sat.throne.fits) fixed.push(['the bishop’s seat', [sat.throne.x, sat.throne.x + 1.75, sat.throne.z - 1.15, sat.throne.z + 1.15]])
  for (const w of l.crypt?.wells ?? []) fixed.push(['the stairs to the crypt', [w.x0 - 0.1, w.x1 + 0.1, w.z0 - 0.1, w.z1]])
  const round = piers(d, l)
  for (const t of things) {
    for (const [name, q] of fixed) if (laps(t, q)) t.meets.push(name)
    if (t.id !== 'piscina' && round.some(([x, z, r]) => near(t, x, z) < r)) t.meets.push('a pier')
    for (const o of things) if (o !== t && laps(t, box(o))) t.meets.push(o.name.charAt(0).toLowerCase() + o.name.slice(1))
    if (/^(steps|shrine|tower)$/.test(t.id) && [t.x - t.hx, t.x + t.hx].some(x => t.z - t.hz < -l.east && Math.hypot(x, t.z - t.hz + l.east) > l.apothem - 0.4)) t.meets.push('the wall of the apse')
    t.meets = [...new Set(t.meets)]
  }
  // How near the back of the lowest step comes to the wall of the apse or to its piers, or to the shrine.
  const wall = Math.min(...round.filter(([, z]) => z < -l.east + 0.1).map(([x, z, r]) => near(things[0], x, z) - r)), last = things.find(t => t.id === 'shrine')
  return { place: p, up, table: p.top + s.high, edge, span, things, floor: edge - p.foot.z1, round: last ? Math.min(wall, p.foot.z0 - (last.z + last.hz)) : wall, posts }
}
