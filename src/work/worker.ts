import { buildBay } from '../build/bay'
import { buffers, edges, packBay, packDouble, SETS, type Packed } from '../build/pack'
import { analyse, type PartId } from '../structure/analyse'
import { repair } from '../structure/repair'
import { shatterPacked } from '../build/shatter'
import { paintSurface } from '../view/surfaces'
import { paintWindow } from '../view/glass'
import type { BayDesign } from '../model/params'
import type { TraceryPlan } from '../build/shapes'
import type { SurfaceId } from '../build/stone'

/** Everything slow that needs no screen: carving, statics, painting and breaking. */
export const jobs = {
  shape: (d: BayDesign) => { const s = packBay(d, buildBay(d)); return [s, buffers(...Object.values(s.stone), ...Object.values(s.glass))] as const },
  double: (d: BayDesign, bays: number) => { const s = packDouble(d, bays); return [s, buffers(...s.stone, ...Object.values(s.glass))] as const },
  forces: (d: BayDesign) => [analyse(d), []] as const,
  repair: (d: BayDesign) => [repair(d), []] as const,
  wires: (stone: Record<string, Packed>) => { const w = Object.fromEntries(SETS.slice(0, 3).map(k => [k, edges(stone[k])])); return [w, Object.values(w).flatMap(e => [e.pos.buffer, e.kind.buffer] as ArrayBuffer[])] as const },
  window: (plan: TraceryPlan, kind: BayDesign['glass'], seed: number) => { const b = paintWindow(plan, kind, seed).transferToImageBitmap(); return [b, [b]] as const },
  surface: (id: SurfaceId) => { const s = paintSurface(id); return [s, [s.colour.buffer, s.normal.buffer] as ArrayBuffer[]] as const },
  shatter: (d: BayDesign, cause: PartId) => { const s = shatterPacked(d, cause); return [s, s.transfer] as const },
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
