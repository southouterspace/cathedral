import type { TraceryPlan } from '../build/shapes'
import type { Plan } from './plan'
import type { StoryWindow } from './windows'

/** A window, or a set of windows that share one picture, which may be given subjects of its own. */
export interface Light { id: string; where: string; pane: string; /** Which picture of that kind. */ turn: number; /** How many medallions it can show. */ room: number; /** How many of them climb each lancet, in the order they are hung. */ lights: number[] }
interface Glazed { plan: Plan; story: readonly StoryWindow[]; windows: Record<string, TraceryPlan>; sheets: Record<string, { count: number }> }

/** Medallions are painted only where they can still be read, on a sheet this many points across. */
export const SHEET = 1024
const legible = (p: TraceryPlan, r: number) => r * Math.min(SHEET / (p.half * 2), SHEET / (p.spring + p.rise - p.sill)) >= 16
/** How the pictures climb one lancet: their radius, how many, and how far from one to the next. */
export function climb(p: TraceryPlan, l: TraceryPlan['lancets'][number]) {
  const top = l.spring + l.rise, r = l.half * 0.74, n = Math.max(1, Math.floor((top - l.half * 0.4 - p.sill) / (r * 2.6)))
  return { top, r, n, gap: (top - l.half * 0.4 - p.sill) / n }
}
/** The rounds along one petal of a wheel. Only the outermost may hold a picture. */
export function petal(p: TraceryPlan, q: NonNullable<TraceryPlan['petals']>[number]) {
  const discs: [number, number, number][] = [], wide = (r: number) => q.w0 + ((q.w1 - q.w0) * (r - q.r0)) / (q.r1 - q.r0)
  for (let r = q.r0 + wide(q.r0); r < q.r1;) {
    const e = wide(r) * 0.86; if (r + e > q.r1 + 0.1) break
    discs.push([Math.sin(q.a) * r, p.spring + Math.cos(q.a) * r, e]); r += e + wide(r + e) * 0.95
  }
  return discs
}
export const hubOf = (p: TraceryPlan) => p.petals && p.roses.find(r => Math.hypot(r.x, r.y - p.spring) < 0.1)
/** A space among the pictures that is left to leafwork. */
export const LEAF = 'leaf'
/** How many medallions a window can show. They are hung in this order: each lancet from the ground up, then the hub of a wheel, its petals and its roundels. */
export function roomIn(p: TraceryPlan): number {
  let n = 0; const hub = hubOf(p)
  for (const l of p.lancets) { const c = climb(p, l); if (legible(p, c.r)) n += c.n }
  if (hub && legible(p, hub.r * 1.06)) n++
  for (const q of p.petals ?? []) { const last = petal(p, q).at(-1); if (last && last[2] >= 0.34 && legible(p, last[2])) n++ }
  if (p.petals) for (const r of p.roses) if (r !== hub && r.r >= 0.3 && legible(p, r.r)) n++
  return n
}

/** The pictures of an aisle window as they are met by someone going east: light by light, each from the ground up. The first light is the western one on the north, and the eastern one on the south. */
export function asMet(p: TraceryPlan, shown: readonly string[], south: boolean): string[] {
  if (!south) return [...shown]
  let at = 0; const each = p.lancets.map(l => { const c = climb(p, l), n = legible(p, c.r) ? c.n : 0; return shown.slice(at, (at += n)) }); return [...each.reverse().flat(), ...shown.slice(at)]
}

/** The name by which a picture is chosen. Bays are counted from the crossing, so that a longer nave moves no one's choice. */
export function lightId(s: Glazed, pane: string, turn: number) {
  if (pane !== 'aisle') return `${pane} ${turn + 1}`
  const w = s.story.find(w => w.layer === turn); if (!w) return `aisle arms ${turn - s.story.length + 1}`
  const i = turn % (s.plan.nave + s.plan.choir), nave = i < s.plan.nave
  return `aisle ${nave ? 'nave' : 'choir'} ${nave ? s.plan.nave - i + 1 : i - s.plan.nave + 2} ${w.side === 'type' ? 'north' : 'south'}`
}
const SIDE = (i: number, n: number) => (i === (n - 1) / 2 ? 'on the axis, over the high altar' : i < (n - 1) / 2 ? `${(n - 1) / 2 - i} from the axis, one side` : `${i - (n - 1) / 2} from the axis, the other side`)
const NAMES: Record<string, (i: number, n: number) => string> = {
  window: (i, n) => `High windows, picture ${i + 1} of ${n}. Every ${n}th bay shows it`, apse: (i, n) => `High window of the apse, ${SIDE(i, n)}`, chapel: (i, n) => `Windows of the chapels round the altar, picture ${i + 1} of ${n}`,
  rose: () => 'The west rose', rose2: () => 'The roses of both transepts', lancet: (i, n) => `Lancets under the transept roses, picture ${i + 1} of ${n}`, side: () => 'Side windows of the transept fronts', corner: () => 'High windows beside the crossing', wall: () => 'Window in the end wall',
}
/** Every window of a whole church whose subjects can be chosen. */
export function lights(s: Glazed): Light[] {
  return Object.entries(s.windows).filter(([pane]) => pane === 'aisle' || NAMES[pane]).flatMap(([pane, plan]) => Array.from({ length: s.sheets[pane].count }, (_, turn) => {
    const id = lightId(s, pane, turn), [, arm, bay, side] = id.split(' ')
    return { id, pane, turn, room: roomIn(plan), lights: plan.lancets.map(l => climb(plan, l)).map(c => (legible(plan, c.r) ? c.n : 0)), where: pane !== 'aisle' ? NAMES[pane](turn, s.sheets[pane].count) : side ? `Aisle window, ${arm}, bay ${bay}, ${side} side` : `Aisle windows of the transepts, picture ${bay}` }
  }))
}

/** The user's own subjects, written as `window=scene,scene` and joined by semicolons. `none` leaves a window to the glazier's pattern. */
export function readPictures(s: string) {
  const out = new Map<string, string[]>()
  for (const one of s.slice(0, 200000).split(';')) {
    const [id, what = ''] = one.split('='), list = what.split(',').filter(x => /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 200)
    if (/^[\w ]{1,40}$/.test(id) && list.length) out.set(id, list.includes('none') ? ['none'] : list)
  }
  return out
}
export const writePictures = (m: ReadonlyMap<string, readonly string[]>) => [...m].filter(([, l]) => l.length).map(([id, l]) => `${id}=${l.join(',')}`).join(';')
