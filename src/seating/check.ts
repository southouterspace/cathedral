import type { BayDesign } from '../model/params'
import type { SeatingDesign } from './design'
import { DEEP, type Seats } from './layout'

export type Need = 'rows' | 'middle' | 'side' | 'doors' | 'wheels' | 'sight' | 'clergy'
export interface Finding { id: Need; label: string; state: 'stands' | 'risk' | 'fails'; say: string; fix?: { label: string; patch: Partial<SeatingDesign>; /** What must change in the church itself. */ church?: Partial<BayDesign> } }

/** Floor that must stay clear between a seat and the row before it, by how many sit in the row. International Building Code, 1030.13. */
export const passage = (count: number, open: 1 | 2) => Math.min(0.559, open === 2 ? 0.305 + 0.0076 * Math.max(0, count - 14) : 0.305 + 0.0152 * Math.max(0, count - 7))
/** Least width of a level way with seats on both sides, and with seats on one; and what bearers with a coffin, or a couple side by side, want. */
export const WAY = { both: 1.07, one: 0.91, walk: 1.83 }
/** Ways out asked for so many people, and the width of doorway for each of them. */
export const exitsFor = (n: number) => (n > 1000 ? 4 : n > 500 ? 3 : n > 49 ? 2 : 1), EACH_OUT = 0.0051

const M = (v: number) => `${v.toFixed(2)} m`, up = (v: number) => Math.ceil(v * 20 - 1e-6) / 20

/** What the seating asks of the floor, with the way to mend whatever falls short. */
export function checkSeats(s: SeatingDesign, q: Seats, d?: BayDesign): Finding[] {
  const out: Finding[] = [], rows = q.blocks.flatMap(b => b.rows), add = (f: Finding) => out.push(f)
  if (rows.length) {
    const clear = s.pitch - DEEP, tight = rows.reduce((a, b) => (passage(b.count, b.open) > passage(a.count, a.open) ? b : a)), need = passage(tight.count, tight.open), ok = clear >= need - 1e-6, pitch = Math.max(up(DEEP + need), s.kneel === 'yes' ? 0.9 : 0)
    add({ id: 'rows', label: 'Between rows', state: !ok ? 'fails' : s.kneel === 'yes' && s.pitch < 0.9 ? 'risk' : 'stands', say: !ok ? `${M(clear)} is clear, and ${M(need)} is asked for a row of ${tight.count}.` : s.kneel === 'yes' && s.pitch < 0.9 ? 'Tight for kneeling. 0.90 m or more from back to back is kinder.' : `${M(clear)} clear to pass.`, ...(!ok ? { fix: { label: `Space them ${M(pitch)}`, patch: { pitch } } } : s.kneel === 'yes' && s.pitch < 0.9 ? { fix: { label: 'Space them 0.90 m', patch: { pitch: 0.9 } } } : {}) })
    if (rows.some(r => r.open === 2 || s.side < 0.76)) add({ id: 'side', label: 'Beside the piers', state: s.side >= WAY.one ? 'stands' : s.side >= 0.76 ? 'risk' : 'fails', say: s.side >= WAY.one ? `${M(s.side)} wide.` : `${M(s.side)} is narrower than the ${M(WAY.one)} asked of a way with seats on one side.`, ...(s.side >= WAY.one ? {} : { fix: { label: 'Widen it to 0.95 m', patch: { side: 0.95 } } }) })
  }
  add({ id: 'middle', label: 'Down the middle', state: s.middle >= WAY.walk ? 'stands' : rows.length && s.middle < WAY.both ? 'fails' : 'risk', say: s.middle >= WAY.walk ? `${M(s.middle)}, room for a procession two by two.` : s.middle < WAY.both ? `${M(WAY.both)} is the least that is asked with seats on both sides.` : 'Tight for a procession, or for bearers with a coffin.', ...(s.middle >= WAY.walk ? {} : { fix: { label: 'Widen it to 1.85 m', patch: { middle: 1.85 } } }) })
  const wide = q.doors.reduce((t, p) => t + p.wide, 0), need = Math.max(0.01, q.all * EACH_OUT), many = exitsFor(q.all), few = q.doors.length < many
  add({ id: 'doors', label: 'Ways out', state: few || wide < need ? 'fails' : 'stands', say: few ? `${q.doors.length} doors, and ${many} are asked for ${q.all} people.` : wide < need ? `The doors are ${wide.toFixed(1)} m wide in all, and ${q.all} people need ${need.toFixed(1)} m.` : `${q.doors.length} doors, ${wide.toFixed(1)} m in all, where ${need.toFixed(1)} m is asked.` })
  if (rows.length) {
    add({ id: 'wheels', label: 'Wheelchair places', state: q.wheels >= q.wanted && (s.wheels === null || q.wheels > 0) ? 'stands' : 'risk', say: q.wheels >= q.wanted ? `${q.wheels}, at the ends of front rows.` : `There is room for ${q.wheels} of ${q.wanted} at the ends of front rows.`, ...(q.wheels < q.wanted && s.cross > 1 ? { fix: { label: 'Add a cross way', patch: { cross: s.cross - 1 } } } : {}) })
    const of = q.seats + q.wheels, share = of ? q.sees / of : 1, screened = d?.choirScreen === 'screen'
    add({ id: 'sight', label: 'Sight of the altar', state: share >= 0.5 ? 'stands' : 'risk', say: screened && share < 0.5 ? 'The stone screen hides the altar. In the period a second altar for the people stood before it.' : `${Math.round(share * 100)} in every hundred seats see it.`, ...(screened && share < 0.5 ? { fix: { label: 'Open the screen', patch: {}, church: { choirScreen: 'rood' } } } : share < 0.5 && s.aisles === 'yes' ? { fix: { label: 'Clear the aisles', patch: { aisles: 'no' } } } : {}) })
  }
  const short = [s.sedilia === 'yes' && !q.sedilia.fits && 'the three seats of the clergy', s.throne === 'yes' && !q.throne.fits && 'the bishop’s seat'].filter(Boolean)
  if (short.length) add({ id: 'clergy', label: 'Seats by the altar', state: 'risk', say: `The choir has no room for ${short.join(' or ')}.` })
  return out
}
