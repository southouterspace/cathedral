import { atRest, buildBelfry } from '../belfry/build'
import type { BelfryDesign } from '../belfry/design'
import { belfryTowers } from '../build/front'
import type { Scope } from '../build/church'
import { buffers, doubleOf, edges, packDouble, packShape, type Packed } from '../build/pack'
import { analyse, type PartId } from '../structure/analyse'
import { analyseChurch, bellsIn } from '../structure/church'
import { repair } from '../structure/repair'
import { modernShape, type Built } from '../build/modern'
import { analyseModern, dream, marvel, works, type ModernDesign, type Wish } from '../modern'
import { shatterPacked, shatterShape } from '../build/shatter'
import { paintSurface } from '../view/surfaces'
import { paintHue, paintWindow } from '../view/glass'
import type { BayDesign } from '../model/params'
import type { TraceryPlan } from '../build/shapes'
import type { SurfaceId } from '../build/stone'

/** Everything slow that needs no screen: carving, statics, painting and breaking. */
export const jobs = {
  shape: (d: Built, scope: Scope, bays: number, belfry: BelfryDesign | null = null) => {
    const s = scope === 'modern' ? modernShape(d.modern!, d) : packShape(d, scope, bays, !!belfry)
    if (belfry && scope === 'church') { s.stone.belfry = atRest(buildBelfry(belfry, belfryTowers(d, s.plan))); s.places.belfry = [{ x: 0, z: 0, turn: 0, id: 'belfry' }] }
    return [s, buffers(...Object.values(s.stone), ...Object.values(s.glass), ...Object.values(s.flame))] as const
  },
  double: (d: Built, scope: Scope, bays: number) => { const s = scope === 'modern' ? doubleOf(modernShape(d.modern!, d)) : packDouble(d, scope, bays); return [s, [...buffers(...s.stone, ...s.glass), s.ground.solid.buffer as ArrayBuffer]] as const },
  forces: (d: BayDesign, scope: Scope, belfry: BelfryDesign | null) => [scope === 'church' ? analyseChurch(d, bellsIn(d, belfry)) : analyse(d), []] as const,
  repair: (d: BayDesign, scope: Scope, belfry: BelfryDesign | null) => [repair(d, scope === 'church' ? x => analyseChurch(x, bellsIn(x, belfry)) : analyse), []] as const,
  wires: (stone: Record<string, Packed>) => { const w = Object.fromEntries(Object.entries(stone).map(([k, p]) => [k, edges(p)])); return [w, Object.values(w).flatMap(e => [e.pos.buffer, e.kind.buffer] as ArrayBuffer[])] as const },
  window: (plan: TraceryPlan, kind: BayDesign['glass'], seed: number, pictures: string[]) => { const b = paintWindow(plan, kind, seed, pictures); return [b, [b.buffer as ArrayBuffer]] as const },
  hue: (seed: number) => { const b = paintHue(seed); return [b, [b.buffer as ArrayBuffer]] as const },
  marvel: (d: ModernDesign) => [marvel(d), []] as const,
  dream: (w: Wish, base: Partial<ModernDesign>) => [dream(w, base), []] as const,
  strain: (d: ModernDesign) => [{ analysis: analyseModern(d), works: works(d) }, []] as const,
  surface: (id: SurfaceId) => { const s = paintSurface(id); return [s, [s.colour.buffer, s.normal.buffer] as ArrayBuffer[]] as const },
  shatter: (d: Built, cause: PartId, codes: Record<string, number>, scope: Scope, belfry: BelfryDesign | null) => { const s = scope === 'modern' ? shatterShape(modernShape(d.modern!, d)) : shatterPacked(d, cause, codes, scope, belfry); return [s, s.transfer] as const },
}
export type Jobs = typeof jobs

const post = self.postMessage as unknown as (m: unknown, transfer?: Transferable[]) => void
self.onmessage = (e: MessageEvent<{ id: number; job: keyof Jobs; args: never[] }>) => {
  const { id, job, args } = e.data
  try {
    const [value, transfer] = (jobs[job] as (...a: never[]) => readonly [unknown, readonly Transferable[]])(...args)
    post({ id, value }, transfer as Transferable[])
  } catch (err) { post({ id, error: String((err as Error)?.stack ?? err) }) }
}
