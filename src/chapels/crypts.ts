import { it } from 'vitest'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { CHAPELS_DEFAULT, type ChapelsDesign } from './design'
import { type CryptKind } from './crypt'
import { tread, type Tread } from '../heights/tread'

/** The crypts that the tests of this folder share: one of each kind under every church that has room for it. */
export const fitted = (d: BayDesign, c: Partial<ChapelsDesign> = {}): BayDesign => ({ ...d, chapels: { ...CHAPELS_DEFAULT, ...c } })
export const all: [string, BayDesign][] = [['default', DEFAULT], ...PRESETS.map(p => [p.id, p.design] as [string, BayDesign])]
export const under = (x: BayDesign, crypt: CryptKind, more: Partial<BayDesign> = {}) => ({ ...fitted(x, { crypt }), ...more })
export const kinds = ['shrine', 'hall', 'ring'] as const, has = all.flatMap(([n, x]) => kinds.map(k => [`${k}, ${n}`, x, k] as const)).filter(([, x, k]) => lay(under(x, k)).crypt)
/** Walks from place to place as a hand on the keys would, and tells of any leap or halt. */
export const walk = (d: BayDesign, stops: [number, number][], from = 0) => {
  const s = packShape(d, 'church', 1), floor = packDouble(d, 'church', 1).ground; let at: Tread = { x: stops[0][0], y: from, z: stops[0][1], turn: 0, dark: false }, leap = 0, stuck = ''; const levels = [at.y]
  for (const [i, [x, z]] of stops.entries()) {
    for (let n = 0; n < 3500; n++) { const dx = x - at.x, dz = z - at.z, l = Math.hypot(dx, dz); if (l < 0.12) break; const go = Math.min(0.06, l), q = tread(s, floor, at, (dx / l) * go, (dz / l) * go); leap = Math.max(leap, Math.abs(q.y - at.y)); at = q }
    if (!stuck && Math.hypot(x - at.x, z - at.z) > 0.3) stuck = `stop ${i} at ${[x, z].map(v => v.toFixed(2))}, stuck at ${[at.x, at.y, at.z].map(v => v.toFixed(2))}`
    levels.push(at.y)
  }
  return { stuck, leap, levels, at }
}
