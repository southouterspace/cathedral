import { baseOf } from '../build/names'
import { m, type BayDesign } from './params'

/** One pier, bay or buttress may be shaped by itself. These are the choices that do not disturb its neighbours. */
export const OWNABLE = {
  frame: ['pierDiameter', 'pierTop', 'flutesFoot', 'flutesTop', 'fluteDepth', 'pierShafts', 'shaftDiameter', 'pierStone', 'capitalSize', 'leafRows', 'leafCount', 'leafCurl', 'baseSize', 'ringSize'],
  panel: ['mouldings', 'triforiumArches', 'triforiumRise', 'lights', 'foils', 'windowWidth', 'windowRise', 'tracery', 'barRoll'],
  aisle: ['lights', 'foils', 'windowWidth', 'windowRise', 'tracery', 'barRoll'],
  buttress: ['pinnacleHeight', 'crockets'],
} as const satisfies Record<string, readonly (keyof BayDesign)[]>
export type OwnSet = keyof typeof OWNABLE
export type Patch = Partial<BayDesign>
/** Which part stands alone: the set it belongs to and the name of its place. */
export interface Own { set: OwnSet; place: string }

const STONES = ['limestone', 'sandstone', 'brick', 'granite', 'marble', 'oak']
/** Sane limits for what a saved patch may hold; the design's own limits are applied where it is typed. */
const MOST: Patch = { pierDiameter: 30, pierTop: 200, flutesFoot: 48, flutesTop: 48, fluteDepth: 1, pierShafts: 32, shaftDiameter: 6, capitalSize: 3, leafRows: 6, leafCount: 48, leafCurl: 4, baseSize: 4, ringSize: 4, mouldings: 8, triforiumArches: 16, triforiumRise: 4, lights: 12, foils: 24, windowWidth: 0.96, windowRise: 4, tracery: 3, barRoll: 4, pinnacleHeight: 120, crockets: 3 }
const isSet = (s: string): s is OwnSet => Object.hasOwn(OWNABLE, s)

/** Reads what was saved, dropping anything that is not a part or not one of its choices. */
export function readOwn(text: string): Record<string, Patch> {
  const out: Record<string, Patch> = {}
  try {
    const all = JSON.parse(text || '{}') as unknown
    if (!all || typeof all !== 'object') return out
    for (const [key, patch] of Object.entries(all).slice(0, 400)) {
      const set = key.split('|')[0]; if (!isSet(set) || !patch || typeof patch !== 'object') continue
      const kept = Object.fromEntries((OWNABLE[set] as readonly (keyof BayDesign)[]).flatMap((k): [string, unknown][] => {
        const v = (patch as Record<string, unknown>)[k]
        return k === 'pierStone' ? (STONES.includes(v as string) ? [[k, v]] : []) : typeof v === 'number' && Number.isFinite(v) ? [[k, Math.min(MOST[k] as number, Math.max(0, v))]] : []
      }))
      if (Object.keys(kept).length) out[key] = kept
    }
  } catch { /* not ours */ }
  return out
}
export const keyOf = (o: Own) => `${o.set}|${o.place}`
export const writeOwn = (all: Record<string, Patch>) => { const kept = Object.entries(all).filter(([, p]) => Object.keys(p).length); return kept.length ? JSON.stringify(Object.fromEntries(kept)) : '' }
export const patchOf = (d: BayDesign, o: Own): Patch => readOwn(d.own)[keyOf(o)] ?? {}
/** The design with one part's choices changed. A choice set back to the common one is forgotten. */
export function withPatch(d: BayDesign, o: Own, p: Patch): string {
  const all = readOwn(d.own), mine = { ...all[keyOf(o)], ...p } as Record<string, unknown>
  for (const k of Object.keys(mine)) if (mine[k] === d[k as keyof BayDesign]) delete mine[k]
  return writeOwn({ ...all, [keyOf(o)]: mine as Patch })
}
export function alike(d: BayDesign, o: Own): string { const all = readOwn(d.own); delete all[keyOf(o)]; return writeOwn(all) }
/** The part that faces this one across the church. */
export function facing(o: Own): Own {
  const swap: Record<string, string> = { south: 'north', north: 'south', east: 'west', west: 'east' }
  return { ...o, place: o.place.replace(/(\w+) side$/, (all, s: string) => (swap[s] ? `${swap[s]} side` : all)) }
}
export const ownOf = (set: string | undefined, place: string | undefined): Own | null => {
  const base = set && baseOf(set)
  return base && place && isSet(base) ? { set: base, place } : null
}
/** The core of a pier in metres, once its patch is laid over the design. */
export const coreOf = (d: BayDesign, p: Patch) => m(p.pierDiameter ?? d.pierDiameter)
