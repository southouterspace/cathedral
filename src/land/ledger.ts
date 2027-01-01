import { lay, type Plan } from '../model/plan'
import type { BayDesign, Soil } from '../model/params'
import { LAND_DEFAULT, SPAN, type LandDesign } from './design'
import { KERB, Site, STANDS, steepest } from './site'

export interface Ledger {
  /** Cubic metres dug away and heaped up to seat the church. */
  cut: number; fill: number
  /** How far the floor stands above the ground at the edge of the platform. */
  least: number; most: number
  /** Thickness at its foot of the tallest wall, for it to hold back the earth behind it. */
  thick: number
  /** Square metres of ground too steep to stay. */
  slips: number
  /** Steps at each door, and doors that have none though they need them. */
  steps: { id: string; n: number }[]; stranded: string[]
}
const PACE = 3
/** Earth between the land as it lies and the land the church needs, over a grid about the platform. */
function earthwork(s: Site, far: number[] | null) {
  let cut = 0, fill = 0, k = 0; const [x1, z0, z1] = span(s)
  for (let z = z0; z < z1; z += PACE) for (let x = -x1; x < x1; x += PACE, k++) { const o = far ? far[k] : s.off(x, z), n = s.natural(x, z), h = o < 0 ? -KERB : s.hold(n, o), d = n - h; if (d > 0) cut += d; else fill -= d }
  return { cut: cut * PACE * PACE, fill: fill * PACE * PACE }
}
const span = (s: Site) => { const xs = s.outline.map(p => p[0]), zs = s.outline.map(p => p[1]); return [Math.max(...xs) + 50, Math.min(...zs) - 50, Math.max(...zs) + 50] }

/**
 * A wall that holds back earth by its weight alone. Rankine's push on its back must not turn it about its toe, twice over.
 * The load of the church behind it is left out, so this is the least it could be.
 */
export const wallFoot = (high: number, soil: Soil) => { const s = Math.sin((STANDS[soil] * Math.PI) / 180), push = (1 - s) / (1 + s); return Math.max(0.6, high * Math.sqrt((2 * push * 20) / (3 * 23))) }

export function reckon(s: Site): Ledger {
  const { cut, fill } = earthwork(s, null), { least, most } = s.drop(), lies = steepest(s.soil) * 1.02; let slips = 0
  for (let z = -190; z <= 190; z += 4) for (let x = -190; x <= 190; x += 4) { const o = s.off(x, z); if (o < 1.5) continue
    // Measured ground has stood as it is for ages, however steep. Only what is dug or heaped there can slide.
    if (s.land.form === 'real' && Math.abs(s.earth(x, z, o) - s.found(x, z)) < 0.2) continue
    const a = (s.earth(x + 1, z) - s.earth(x - 1, z)) / 2, b = (s.earth(x, z + 1) - s.earth(x, z - 1)) / 2; if (Math.hypot(a, b) > lies) slips += 16 }
  return { cut, fill, least, most, thick: s.land.edge === 'walls' && most > 1 ? wallFoot(most, s.soil) : 0, slips, steps: s.flights.map(f => ({ id: f.id, n: f.treads.length })), stranded: s.stranded }
}

/** The height of floor at which the earth dug away is enough to fill the hollows, and no more. */
export function evenFloor(land: LandDesign, d: BayDesign, l: Plan = lay(d)): number {
  const first = new Site(land, l, d.soil), far: number[] = [], [x1, z0, z1] = span(first); for (let z = z0; z < z1; z += PACE) for (let x = -x1; x < x1; x += PACE) far.push(first.off(x, z))
  let [lo, hi] = SPAN.floor as unknown as [number, number]
  for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2, w = earthwork(new Site({ ...land, floor: mid }, l, d.soil, first.moved), far); if (w.cut > w.fill) lo = mid; else hi = mid }
  const at = Math.round(((lo + hi) / 2) * 10) / 10; return Math.abs(at) < 0.05 ? LAND_DEFAULT.floor : at
}
