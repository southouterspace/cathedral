import type { BayDesign } from '../model/params'

/** Where the altar stands, and the floor its steps take. `half` and the two ends are of the top step; `foot` is the lowest. */
export interface Platform { z: number; n: number; rise: number; tread: number; top: number; half: number; z0: number; z1: number; foot: { half: number; z0: number; z1: number } }
/** As the furniture has it where no sanctuary has been designed. */
const PLAIN = { forward: 0, rise: 0.17, tread: 0.42 }
/** The altar on its steps, from the choices alone, so that a crypt can be dug to suit it. `east` is where the apse begins to bend, and `a` half the width of the choir. */
export function platformOf(d: BayDesign, east: number, a: number): Platform {
  const s = d.sanctuary, n = Math.max(0, Math.round(d.altarSteps)), { forward, rise, tread } = s ?? PLAIN, z = -east + a * 0.12 + forward, run = Math.max(0, n - 1) * tread
  const half = s ? s.wide / 2 + s.beside : Math.min(3.1, a * 0.42), z0 = s ? z - s.deep / 2 - s.back : z - 1.5, z1 = s ? z + s.deep / 2 + s.before : z + 1.9
  return { z, n, rise, tread, top: n * rise, half, z0, z1, foot: { half: half + run, z0: z0 - run * (s ? 1 : 0.5), z1: z1 + run } }
}
