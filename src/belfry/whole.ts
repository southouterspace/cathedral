import type { Check } from '../structure/analyse'
import type { BelfryDesign, Measure } from './design'
import { clampBelfry, RANGE } from './design'
import { isStage, STAGE_KEYS, stageAt, type Stage } from './stage'

/** What the church keeps of its towers, in metres. `openings` is how many stand side by side on a face. */
export interface Body { height: number; wall: number; spire: number; openings: number }
/** A belfry and its towers together, as the panel shapes them. */
export type Whole = BelfryDesign & Body
export type WholeMeasure = Measure | keyof Body
export const BODY_RANGE: Record<keyof Body, readonly [number, number, number]> = { height: [39, 88, 0.5], wall: [0.8, 2.9, 0.05], spire: [0, 84, 0.5], openings: [1, 4, 1] }
const BODY_HARD: Record<keyof Body, [number, number]> = { height: [20, 227], wall: [0.33, 5.1], spire: [0, 227], openings: [1, 6] }
export const isBody = (k: string): k is keyof Body => k in BODY_RANGE
export const rangeOf = (k: WholeMeasure) => (isBody(k) ? BODY_RANGE[k] : RANGE[k])
export const clampWhole = (k: WholeMeasure, v: number) => { if (!isBody(k)) return clampBelfry(k, v); const c = Math.min(BODY_HARD[k][1], Math.max(BODY_HARD[k][0], v)); return k === 'openings' ? Math.round(c) : c }

/** Which towers the hand is on. */
export type Hold = 'both' | 'north' | 'south'
/** What the controls show for the towers in hand. */
export const held = (w: Whole, on: Hold): Whole => ({ ...w, ...stageAt(w, on === 'north' ? 'north' : 'south') })
/** Changes the towers in hand and leaves the other as it was. */
export function reshape(w: Whole, on: Hold, patch: Partial<Whole>): Whole {
  const stage: Partial<Stage> = {}, rest: Partial<Whole> = {}; for (const [k, v] of Object.entries(patch)) Object.assign(isStage(k) ? stage : rest, { [k]: v })
  const out = { ...w, ...rest, north: { ...(rest.north ?? w.north) } }, north = out.north as Record<string, unknown>, now = w as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(stage)) {
    if (on === 'both') { (out as unknown as Record<string, unknown>)[k] = v; delete north[k] }
    else if (on === 'north') north[k] = v
    else { if (!(k in north)) north[k] = now[k]; (out as unknown as Record<string, unknown>)[k] = v }
  }
  for (const k of STAGE_KEYS) if (north[k] === (out as unknown as Record<string, unknown>)[k]) delete north[k]
  return out
}
export const alike = (w: Whole) => !Object.keys(w.north).length

const EIGHT = ['stone', 'openwork', 'lead']
/** Choosing a kind of top also gives it a height that suits it, where the present one would look wrong. `wide` is the tower's width. */
export function topPatch(w: Whole, on: Hold, top: Stage['top'], wide: number): Partial<Whole> {
  const now = held(w, on), tall = w.spire * now.spireShare, low = !EIGHT.includes(top)
  if (top === 'flat') return { top }
  const want = top === 'pyramid' ? wide * 1.1 : top === 'saddle' ? wide * 0.95 : wide * 4.4, fits = low ? tall > wide * 0.5 && tall < wide * 2 : tall > wide * 2.2
  if (fits) return { top, ...(top === 'openwork' && now.lantern < 0.2 ? { lantern: 0.3 } : {}) }
  // One tower takes its own share of the height, so that its neighbour keeps what it has.
  const own = on === 'both' || w.spire < 2 ? { spire: Math.round(want * 2) / 2, spireShare: 1 } : { spireShare: Math.round((want / w.spire) * 100) / 100 }
  return { top, ...own, ...(top === 'openwork' && now.lantern < 0.2 ? { lantern: 0.3 } : {}) }
}

/** Remedies for a tower or a spire that would fail, tried one by one. */
export function steady(w: Whole, part: string, judge: (w: Whole) => Check[]): { say: string; patch: Partial<Whole> }[] {
  const tries: { say: string; patch: Partial<Whole> }[] = [], r = (v: number, s = 0.5) => Math.round(v / s) * s
  for (const k of [0.2, 0.4, 0.7, 1]) tries.push({ say: `Make the walls ${r(w.wall + k, 0.05).toFixed(2)} m thick`, patch: { wall: r(w.wall + k, 0.05) } })
  if (part === 'spire') { for (const k of [0.9, 0.8, 0.65, 0.5]) tries.push({ say: `Lower the spires to ${r(w.spire * k)} m`, patch: { spire: r(w.spire * k) } }); tries.push({ say: 'Make the spire as wide as the tower allows', patch: { spireWide: 1, north: { ...w.north, spireWide: 1 } } }) }
  else { for (const k of [0.95, 0.88, 0.8, 0.7]) tries.push({ say: `Lower the towers to ${r(w.height * k)} m`, patch: { height: r(w.height * k) } }); for (const k of [0.8, 0.6, 0.4]) tries.push({ say: `Lower the spires to ${r(w.spire * k)} m`, patch: { spire: r(w.spire * k) } }) }
  const out: typeof tries = [], kinds = new Set<string>()
  for (const t of tries) { const kind = Object.keys(t.patch)[0]; if (kinds.has(kind)) continue; const c = judge({ ...w, ...t.patch }); if (c.every(x => x.status === 'stands' || x.part !== part)) { kinds.add(kind); out.push(t); if (out.length === 2) break } }
  return out
}

/** Whole towers to start from, each after a real one. */
export const MODELS: { name: string; text: string; patch: Partial<Stage>; /** Height of the spire against the width of the tower. */ spire: number; openings: number }[] = [
  { name: 'After Chartres, south', text: 'A plain eight-sided spire of stone, finished about 1165.', spire: 5, openings: 1, patch: { top: 'stone', lantern: 0.14, lucarnes: 1, arris: 'roll', finial: 'cross', rows: 2, openTall: 0.72, sharp: 1.5, lights: 1, cusps: 'no', rolls: 3, shafts: 'yes', hood: 'gable', hoodTall: 0.8, buttress: 1, parapet: 'plain', corners: 'pinnacles', cornerTall: 1, gargoyles: 'no', spireWide: 1 } },
  { name: 'After Laon', text: 'No spire, and open turrets at the corners. Villard de Honnecourt drew them about 1230 and said he had seen none finer.', spire: 0, openings: 1, patch: { top: 'flat', rows: 2, openTall: 0.86, sharp: 1.6, lights: 1, cusps: 'no', rolls: 4, shafts: 'yes', hood: 'label', buttress: 0.5, parapet: 'pierced', corners: 'turrets', cornerTall: 1.3, gargoyles: 'yes', finial: 'none' } },
  { name: 'After Paris', text: 'Flat towers with one tall pair of openings on each face.', spire: 0, openings: 2, patch: { top: 'flat', rows: 1, openTall: 0.84, openWide: 0.66, sharp: 1.7, lights: 1, cusps: 'no', rolls: 5, shafts: 'yes', hood: 'label', buttress: 0.9, parapet: 'quatrefoils', corners: 'none', gargoyles: 'yes', finial: 'none' } },
  { name: 'After Freiburg', text: 'A spire of nothing but tracery over an open eight-sided storey, the first of its kind, finished about 1330.', spire: 5.4, openings: 1, patch: { top: 'openwork', lantern: 0.34, arris: 'crockets', finial: 'cross', rows: 1, openTall: 0.8, sharp: 2, lights: 2, foils: 4, cusps: 'yes', rolls: 2, shafts: 'yes', hood: 'gable', hoodTall: 1.2, buttress: 1.1, parapet: 'pierced', corners: 'pinnacles', cornerTall: 1.2, gargoyles: 'yes', spireWide: 1 } },
  { name: 'After a village near Paris', text: 'A saddleback roof between two gables, looking west and east, as is usual in that country.', spire: 0.95, openings: 2, patch: { top: 'saddle', rows: 1, openTall: 0.55, openWide: 0.55, sharp: 1.4, lights: 1, cusps: 'no', rolls: 2, shafts: 'yes', hood: 'label', buttress: 0.9, parapet: 'none', corners: 'none', gargoyles: 'no', arris: 'plain', finial: 'cross' } },
]
export const modelPatch = (m: (typeof MODELS)[number], wide: number): Partial<Whole> => ({ ...m.patch, spireShare: 1, openings: m.openings, spire: Math.round(m.spire * wide * 2) / 2 })
