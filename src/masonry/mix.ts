import { MATERIALS } from '../structure/materials'
import type { Quarry } from './quarries'

/** How many stones may be mixed for one church. The shader keeps a place for each. */
export const OWN_MOST = 12
/** What may be set, from least to most. Sizes are cells in a metre. */
export const RANGE = {
  cloud: { much: [0, 1, 0.01], size: [0.5, 80, 0.1], drawn: [1, 12, 0.1] },
  vein: { much: [0, 1, 0.01], size: [0.5, 12, 0.1], wide: [0.02, 0.2, 0.005] },
  speck: { much: [0, 1, 0.01], size: [15, 220, 1], rare: [0.05, 0.5, 0.01] },
  pores: [0, 1, 0.01], density: [1000, 3000, 10], strength: [1, 25, 0.5],
} as const
type Span = readonly [number, number, number]
const KINS = ['limestone', 'sandstone', 'tufa', 'granite', 'marble'] as const
export type Kin = (typeof KINS)[number]
export const KIN_IDS: readonly Kin[] = KINS
const hex = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or)
const words = (v: unknown, or: string) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) || or : or)
const within = (v: unknown, [low, high]: Span, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or)
const layer = (v: unknown, a: Span, b: Span, c: Span): [string, number, number, number] | undefined => (Array.isArray(v) ? [hex(v[0], '#808080'), within(v[1], a, 0.5), within(v[2], b, b[0]), within(v[3], c, c[0])] : undefined)

/** Reads the stones that were mixed by hand, and drops whatever is not one. */
export function readOwnStones(x: unknown): Quarry[] {
  const out: Quarry[] = []
  for (const y of Array.isArray(x) ? (x as unknown[]) : []) {
    if (!y || typeof y !== 'object' || out.length === OWN_MOST) continue
    const q = y as Record<string, unknown>, id = q.id; if (typeof id !== 'string' || !/^own-[a-z0-9]{1,12}$/.test(id) || out.some(o => o.id === id)) continue
    const kin = KINS.find(k => k === q.kin) ?? 'limestone', R = RANGE
    out.push({
      id, name: words(q.name, 'My stone'), from: 'Mixed by you', hue: 'cream', kin, tone: hex(q.tone, '#d8ceb8'), ...(q.shine === undefined ? {} : { shine: hex(q.shine, '#c8bea8') }),
      cloud: layer(q.cloud, R.cloud.much, R.cloud.size, R.cloud.drawn), vein: layer(q.vein, R.vein.much, R.vein.size, R.vein.wide), speck: layer(q.speck, R.speck.much, R.speck.size, R.speck.rare),
      pores: within(q.pores, R.pores, 0), density: within(q.density, R.density, MATERIALS[kin].density), strength: within(q.strength, R.strength, MATERIALS[kin].strength), used: '', note: '', source: '',
    })
  }
  return out
}
/** What the statics need of a stone: everything that is only seen is left out. */
export const asStatics = (q: Quarry): Quarry => ({ id: q.id, name: q.name, from: '', hue: 'cream', kin: q.kin, density: q.density, strength: q.strength, tone: q.tone, used: '', note: '', source: '' })
/** A copy of any stone, to be changed at will. */
export function copyOf(q: Quarry, own: readonly Quarry[]): Quarry {
  let n = 1; while (own.some(o => o.id === `own-${n}`)) n++
  const [made] = readOwnStones([{ ...q, id: `own-${n}`, name: own.some(o => o.id === q.id) ? `${q.name} again` : `My ${q.name}`, density: q.density ?? MATERIALS[q.kin].density, strength: q.strength ?? MATERIALS[q.kin].strength }])
  return made
}
