import { atRest, buildBelfry } from '../belfry/build'
import type { BelfryDesign } from '../belfry/design'
import type { OrganDesign } from '../organ/design'
import { blockGround, buildOrgan, packOrgan } from '../organ/build'
import { bulkOf, layoutOrgan } from '../organ/layout'
import { stopAt } from '../heights/walk'
import { pack as packLand, type LandDesign } from '../land/design'
import { podium } from '../land/podium'
import { evenFloor, reckon } from '../land/ledger'
import { Site } from '../land/site'
import { settle } from '../land/tools'
import { lay } from '../model/plan'
import { belfryTowers } from '../build/front'
import type { Scope } from '../build/church'
import { kindOf } from '../build/stone'
import { buffers, edges, merge, packDouble, packShape, type Packed } from '../build/pack'
import { analyse, type PartId } from '../structure/analyse'
import { judgeChurch, withStage } from '../structure/church'
import { reach } from '../structure/reach'
import { senses, trials } from '../structure/trials'
import { repair } from '../structure/repair'
import { shatterPacked } from '../build/shatter'
import { slice, type Solid } from '../drawings/slice'
import type { MasonryDesign } from '../masonry/design'
import { grained } from '../masonry/grained'
import { quarry } from '../masonry/quarries'
import { paintSurface, type Surface } from '../view/surfaces'
import { paintWindow } from '../view/glass'
import { SOLID, type BayDesign } from '../model/params'
import type { Lamp } from '../lighting/place'
import { near } from '../lighting/reach'
import { lit, type Air } from '../lighting/trace'
import type { TraceryPlan } from '../build/shapes'
import type { SurfaceId } from '../build/stone'

/** The stone that is being cut for drawings, kept here between one cut and the next. */
let laid: Solid[] = []

/** Everything slow that needs no screen: carving, statics, painting and breaking. */
export const jobs = {
  shape: (d: BayDesign, scope: Scope, bays: number, belfry: BelfryDesign | null = null, organ: OrganDesign | null = null) => {
    d = withStage(d, belfry); const s = packShape(d, scope, bays, !!belfry)
    if (belfry && scope === 'church') { const b = buildBelfry(belfry, belfryTowers(d, s.plan)); let first = b.stone.kind.length; s.stone.belfry = atRest(b); s.bells = b.bells.map(q => { const at = first, count = q.metal.kind.length; first += count; return { first: at, count, x: q.x, y: q.y, z: q.z, way: q.way, angle: q.angle, period: q.period, tower: q.tower } }).sort((p, q) => q.count - p.count); s.places.belfry = [{ x: 0, z: 0, turn: 0, id: 'belfry' }] }
    if (organ && scope === 'church') { const l = layoutOrgan(organ, d, s.plan); s.stone.organ = packOrgan(buildOrgan(organ, l), d); s.places.organ = [{ x: 0, z: 0, turn: 0, id: 'organ' }]; if (s.upper) s.upper = { ...s.upper, ways: stopAt(s.upper.ways, bulkOf(l)) } }
    return [s, buffers(...Object.values(s.stone), ...Object.values(s.glass), ...Object.values(s.flame))] as const
  },
  double: (d: BayDesign, scope: Scope, bays: number, organ: OrganDesign | null = null) => { const s = packDouble(d, scope, bays); if (organ && scope === 'church') blockGround(s.ground, layoutOrgan(organ, d)); return [s, [...buffers(...s.stone, ...s.glass), s.ground.solid.buffer as ArrayBuffer]] as const },
  /** The platform under the church, its walls and its steps. */
  podium: (d: BayDesign, land: LandDesign, fallen: boolean) => { const p = merge(podium(new Site(land, lay(d), d.soil), fallen).build().map(q => ({ g: q.geometry, kind: kindOf(d, q.part, q.finish) }))); return [p, buffers(p)] as const },
  reckon: (d: BayDesign, land: LandDesign) => [reckon(new Site(land, lay(d), d.soil)), []] as const,
  evenFloor: (d: BayDesign, land: LandDesign) => [evenFloor(land, d), []] as const,
  /** Lets all the ground slide to where it can rest, and answers with the hand work as it then lies. */
  settleLand: (d: BayDesign, land: LandDesign) => { const s = new Site(land, lay(d), d.soil); settle(s); return [packLand(s.moved), []] as const },
  forces: (d: BayDesign, scope: Scope, belfry: BelfryDesign | null) => [scope === 'church' ? judgeChurch(d, belfry) : analyse(d), []] as const,
  repair: (d: BayDesign, scope: Scope, belfry: BelfryDesign | null) => [repair(d, scope === 'church' ? x => judgeChurch(x, belfry) : analyse), []] as const,
  trials: (d: BayDesign, belfry: BelfryDesign | null) => { const x = withStage(d, belfry); return [{ trials: trials(x), senses: senses(x) }, []] as const },
  reach: (d: BayDesign, scope: Scope, belfry: BelfryDesign | null) => { const judge = scope === 'church' ? (x: BayDesign) => judgeChurch(x, belfry) : analyse; return [{ now: reach(d, judge), stone: reach({ ...d, ...SOLID }, judge) }, []] as const },
  wires: (stone: Record<string, Packed>) => { const w = Object.fromEntries(Object.entries(stone).map(([k, p]) => [k, edges(p)])); return [w, Object.values(w).flatMap(e => [e.pos.buffer, e.kind.buffer] as ArrayBuffer[])] as const },
  lay: (stone: Solid[]) => { laid = stone; return [null, []] as const },
  slice: (n: [number, number, number], w: number) => { const f = slice(laid, n, w); return [f, [f.pos.buffer, f.idx.buffer] as ArrayBuffer[]] as const },
  window: (plan: TraceryPlan, kind: BayDesign['glass'], seed: number, pictures: string[]) => { const b = paintWindow(plan, kind, seed, pictures); return [b, [b.buffer as ArrayBuffer]] as const },
  grained: (s: Surface, tile: number, id: string, polished: boolean) => { const c = grained(s, tile, quarry(id)!, polished); return [c, [c.buffer] as ArrayBuffer[]] as const },
  surface: (id: SurfaceId, m?: MasonryDesign) => { const s = paintSurface(id, m); return [s, [s.colour.buffer, s.normal.buffer] as ArrayBuffer[]] as const },
  /** Follows the light of one group of lamps through the church. */
  lit: (d: BayDesign, lamps: Lamp[], outside: boolean) => { const r = lit(d, lamps, outside); return [r, [r.maps.buffer, r.air.buffer, r.glare.buffer, r.around.buffer, ...Object.values(r.lux).map(a => a.buffer)] as ArrayBuffer[]] as const },
  near: (lamps: Lamp[], maps: Float32Array, strength: number[], outside: Air) => { const n = near(lamps, maps, strength, outside); return [n, [n.list.buffer as ArrayBuffer]] as const },
  shatter: (d: BayDesign, cause: PartId, codes: Record<string, number>, scope: Scope, belfry: BelfryDesign | null) => { const s = shatterPacked(withStage(d, belfry), cause, codes, scope, belfry); return [s, s.transfer] as const },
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
