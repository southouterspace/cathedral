import type { Vec3 } from '../build/mesh'
import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { chord, HALF, doorAt, towerLevels, towerStair, transeptStair, ways, drumOf, type Turret, type TowerStair, type Ways } from './plan'
import { runs, wheelOf, world, type Run } from './runs'
import { heightAt, HALF_DOOR, type Vice } from './vice'

/** Where the middle of a walker may be: feet at `y`, and never nearer to a wall than their shoulders allow. `dark` places need a lantern. */
export type Stretch =
  | { k: 'strip'; a: Vec3; b: Vec3; w: number; dark: boolean }
  | { k: 'ring'; x: number; y: number; z: number; r0: number; r1: number; dark: boolean }
  | { k: 'vice'; v: Vice; r0: number; r1: number; dark: true }
/** An opening in the floor, where nothing but a stretch may be stood upon. */
export interface Hole { x0: number; x1: number; z0: number; z1: number }
/** A way from below to above, told at its stops. */
export interface Climb { points: Vec3[]; stops: Stop[] }
export interface Stop { at: number; id: StopId; yaw: number; pitch: number }
export type StopId = 'door' | 'triforium' | 'ledge' | 'gutter' | 'roof' | 'wheel' | 'bells' | 'top'
export interface Upper { ways: Stretch[]; holes: Hole[]; climb: Climb | null; /** Steps from the floor to the highest place that can be reached. */ steps: number; /** What could not be built in this design, in words. */ missing: string[]; /** False where the only ways are those down to a crypt. */ high?: false }

const TAU = Math.PI * 2, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const near = (w: Stretch, x: number, y: number, z: number): Vec3 => {
  if (w.k === 'strip') {
    const [ax, ay, az] = w.a, ux = w.b[0] - ax, uz = w.b[2] - az, l = Math.hypot(ux, uz) || 1, dx = ux / l, dz = uz / l, t = clamp((x - ax) * dx + (z - az) * dz, 0, l), s = clamp((z - az) * dx - (x - ax) * dz, -w.w, w.w)
    return [ax + dx * t - dz * s, ay + (w.b[1] - ay) * (t / l), az + dz * t + dx * s]
  }
  if (w.k === 'ring') { const a = Math.atan2(z - w.z, x - w.x), r = clamp(Math.hypot(x - w.x, z - w.z), w.r0, w.r1); return [w.x + Math.cos(a) * r, w.y, w.z + Math.sin(a) * r] }
  const { v } = w, u = turned(v, x, y, z), a = v.doors[0].to + v.sense * u, r = clamp(Math.hypot(x - v.x, z - v.z), w.r0, w.r1)
  return [v.x + Math.cos(a) * r, heightAt(v, u), v.z + Math.sin(a) * r]
}
/** How far someone at this spot has turned since the foot of the stair, taking the winding nearest to their feet. */
export function turned(v: Vice, x: number, y: number, z: number) {
  const end = v.knots[v.knots.length - 1].u, first = (((Math.atan2(z - v.z, x - v.x) - v.doors[0].to) * v.sense) % TAU + TAU) % TAU; let best = 0, least = Infinity
  for (let u = first - TAU; u <= end + TAU; u += TAU) { const c = clamp(u, -HALF_DOOR, end), off = Math.abs(heightAt(v, c) - y) + Math.abs(c - u) * 0.6; if (off < least) { least = off; best = c } }
  return best
}

export interface Foot { x: number; y: number; z: number }
/** How high a foot is lifted without thinking about it. */
const LIFT = 0.3
/** The nearest spot of any stretch to where the walker would go. */
export function reach(list: Stretch[], from: Foot, x: number, z: number) {
  let best: { x: number; y: number; z: number; way: Stretch; off: number } | null = null
  for (const w of list) {
    const q = near(w, x, from.y, z), off = Math.hypot(q[0] - x, q[2] - z)
    if (Math.abs(q[1] - from.y) > LIFT || (best && off >= best.off)) continue
    best = { x: q[0], y: q[1], z: q[2], way: w, off }
  }
  return best
}
/** One short pace along the stretches, sliding along their edges. Null where no stretch leads that way. */
export function pace(list: Stretch[], from: Foot, dx: number, dz: number) {
  const long = Math.hypot(dx, dz), q = reach(list, from, from.x + dx, from.z + dz)
  return q && q.off < long * 0.97 + 1e-6 && Math.hypot(q.x - from.x, q.z - from.z) < long * 2.5 + 0.02 ? q : null
}

type Put = (x: number, y: number, z: number) => Vec3
/** Moves a stair from the space of a front to that of the church. */
const carried = (v: Vice, put: Put, turn: number, id: string): Vice => { const [x, , z] = put(v.x, 0, v.z); return { ...v, id, x, z, doors: v.doors.map(d => ({ ...d, to: d.to - turn })) } }

/** Every place above the floor that a walker can reach. */
export function upper(d: BayDesign, l: Plan): Upper {
  const w = ways(d, l), g = l.g, list: Stretch[] = [], missing: string[] = [], tight = HALF - 0.24
  const strip = (a: Vec3, b: Vec3, wide: number, dark = false) => list.push({ k: 'strip', a, b, w: Math.max(0.02, wide), dark })
  const fronts: { turn: number; put: Put; name: string }[] = [1, -1].map(s => ({ turn: s > 0 ? 0 : Math.PI, name: s > 0 ? 'south arm' : 'north arm', put: (x, y, z) => [s * (l.south + x), y, s * z] }))
  const west: Put = (x, y, z) => [-z, y, l.west + x]
  const vices: Record<string, Vice> = {}
  const spiral = (t: Turret, put: Put, turn: number, id: string) => { const v = carried(t.vice, put, turn, id); vices[id] = v; list.push({ k: 'vice', v, r0: v.newel + (v.r - v.newel) * 0.4, r1: v.newel + (v.r - v.newel) * 0.7, dark: true }) }
  const { tri, ledge, gutter, attic } = w, B = attic?.y ?? 0, zin = attic ? attic.reach - HALF : 0, zg = gutter ? (gutter.c0 + gutter.c1) / 2 : 0, zt = tri ? (tri.c0 + tri.c1) / 2 : 0, zl = w.xo + 0.4
  for (const f of fronts) for (const k of [1, -1] as const) {
    const t = transeptStair(d, l, w, k); if (!t) continue
    const v = t.vice, cx = v.x, cz = Math.abs(v.z), C = chord(t.r) - 0.25, has = (id: string) => v.doors.some(q => q.id === id), put: Put = (x, y, z) => f.put(x, y, k * z)
    spiral(t, f.put, f.turn, `${f.name} ${k}`)
    strip(put(-1.6, 0, cz), put(-0.4, 0, cz), 0.3); strip(put(-0.6, 0, cz), put(cx - C, 0, cz), tight, true)
    if (has('triforium')) { const y = tri!.y; strip(put(-0.6, y, zt), put(cx, y, zt), tight * 0.8, true); strip(put(cx, y, zt), put(cx, y, cz - C), tight, true) }
    if (has('ledge')) { const y = ledge!.y; strip(put(-0.8, y, zl), put(0.45, y, zl), 0.14); strip(put(0.45, y, zl), put(0.45, y, cz), 0.16); strip(put(0.45, y, cz), put(cx - C, y, cz), tight, true) }
    if (has('roof')) {
      const y = w.head; strip(put(cx, y, cz - C), put(cx, y, attic ? zin : zg), tight, true)
      if (gutter) strip(put(cx, y, zg), put(-0.7, y, zg), 0.12)
      if (attic) { strip(put(cx, y, zin), put(0.95, y, zin), tight, true); strip(put(0.95, y, zin), put(0, B, zin), tight, true); strip(put(0, B, zin), put(-0.55, B, zin), tight, true); strip(put(-0.55, B, zin), put(-0.55, B, 0), 0.25, true) }
    }
  }
  if (!Object.keys(vices).length) missing.push('The aisles are too narrow for a stair beside the transept doors.')
  if (d.heights!.triforium === 'yes' && !tri) missing.push('The walls are too thin for a passage in the triforium.')
  if (d.heights!.ledge === 'yes' && !ledge) missing.push('The flying buttresses leave no headroom for a walk below the high windows.')
  if (ledge && Object.keys(vices).length && !Object.values(vices).some(v => v.doors.some(q => q.id === 'ledge'))) missing.push('The stairs cannot turn to a door at the walk below the high windows. Try another riser or width.')
  if (d.heights!.boards === 'yes' && !attic) missing.push('The great roof is too low to stand in.')

  // ---- Along the walls
  for (const r of runs(l)) {
    const at = (x: number, y: number, s: number) => world(r, x, y, s), along = (x: number, y: number, wide: number, a = r.lo(x), b = r.hi(x)) => strip(at(x, y, a), at(x, y, b), wide)
    /** An arm's ways begin at the crossing and end a little short of what closes them. */
    const from = (t: number) => r.inner * t, to = (x: number, less: number) => (r.inner > 0 ? r.hi(x) : r.lo(x)) - r.inner * (/nave/.test(r.name) ? less : 0)
    if (ledge) { if (r.inner) { const t = w.bay - 0.42; along(zl, ledge.y, 0.14, from(t), to(zl, 0.45)); strip(at(zl, ledge.y, from(t)), at(t, ledge.y, from(t)), 0.1) } else along(zl, ledge.y, 0.14) }
    if (gutter) { if (r.inner) along(zg, gutter.y, 0.12, from(zg), to(zg, 0.45)); else along(zg, gutter.y, 0.12) }
    if (tri && r.inner) {
      const end = Math.abs(r.far || to(0, 0)) - (r.name.startsWith('choir') ? 0.8 : 0.4), y = tri.y
      along(zt, y, tight * 0.8, from(w.turn), from(end)); strip(at(zt, y, from(w.turn)), at(w.xo + 0.3, y, from(w.turn)), 0.14, true); strip(at(w.xo + 0.3, y, from(w.turn)), at(w.turn, y, from(w.turn)), 0.25, true)
    }
  }
  // ---- Under the great roof
  if (attic && l.dome) {
    const from = l.dome.S + 0.35, half = 0.28
    for (const s of [1, -1]) strip([s * from, B, 0], [s * (l.south - 0.55), B, 0], half, true)
    strip([0, B, from], [0, B, l.west - 0.45], half, true); strip([0, B, -from], [0, B, -l.east + 0.6], half, true)
  } else if (attic) {
    const q = w.deck, m = (q + 0.55) / 2 + 0.05, half = 0.28
    for (const [a, b] of [[[-m, -m], [m, -m]], [[m, -m], [m, m]], [[m, m], [-m, m]], [[-m, m], [-m, -m]]]) strip([a[0], B, a[1]], [b[0], B, b[1]], 0.3, true)
    for (const s of [1, -1]) strip([s * m, B, 0], [s * (l.south - 0.55), B, 0], half, true)
    strip([0, B, m], [0, B, l.west - 0.45], half, true); strip([0, B, -m], [0, B, -l.east + 0.6], half, true)
  }
  // ---- The west towers
  const lv = towerLevels(d, l), towers: Record<string, TowerStair> = {}
  for (const k of [1, -1] as const) {
    const t = towerStair(d, l, w, k); if (!t) continue
    const id = k > 0 ? 'north tower' : 'south tower', v = t.vice, cx = v.x, cz = Math.abs(v.z), C = chord(t.r) - 0.25, put: Put = (x, y, z) => west(x, y, k * z), za = g.outer - g.outerWall / 2 - HALF - 0.12
    towers[id] = t; spiral(t, west, -Math.PI / 2, id)
    const deep = Math.min(2 * HALF, cx - t.r - 0.1) / 2
    strip(put(-1.1, 0, za), put(deep, 0, za), tight); strip(put(deep, 0, za), put(deep, 0, cz), 0.12, true); strip(put(deep, 0, cz), put(cx - C, 0, cz), tight, true)
    for (const o of v.doors) {
      if (o.id === 'floor') continue
      if (o.id === 'top') {
        const y = o.y, r0 = drumOf(lv.slim) + 0.24, r1 = Math.max(r0 + 0.05, lv.slim - 0.22 - 0.22), c = Math.SQRT1_2, from = t.off - C * c, to = r1 * c
        strip(put(lv.xc + from, y, lv.zc + from), put(lv.xc + to, y, lv.zc + to), 0.18); const [x, , z] = put(lv.xc, y, lv.zc)
        list.push({ k: 'ring', x, y, z, r0, r1, dark: false }); continue
      }
      const half = o.id === 'bells' ? lv.open : lv.blind, X = doorAt(half, t.off, t.R), y = o.y, inner = half - (o.id === 'bells' ? 0.24 : 0.5), P = (a: number, b: number) => (Math.abs(o.to - Math.PI) < 1e-6 ? put(lv.xc + a, y, lv.zc + b) : put(lv.xc + b, y, lv.zc + a))
      const rim = Math.min(t.off + HALF, (o.id === 'bells' ? lv.slim : lv.h) - 0.06), mid = (t.off - HALF + rim) / 2, wide = (rim - t.off + HALF) / 2 - 0.22
      strip(P(t.off - C, mid), P(X, mid), wide, true); strip(P(X, mid), P(X, inner), tight, true)
      if (o.id === 'bells') { const e = half - 0.24, n = Math.min(e, t.off - t.R / Math.cos(Math.PI / 8) + 0.0); for (const s of [1, -1]) { strip(put(lv.xc - e, y, lv.zc + s * e), put(lv.xc + (s > 0 ? n - 0.24 : e), y, lv.zc + s * e), 0.02, true); strip(put(lv.xc + s * e, y, lv.zc - e), put(lv.xc + s * e, y, lv.zc + (s > 0 ? n - 0.24 : e)), 0.02, true) } }
      else { const e = half - 0.45, n = Math.min(e, t.off - t.R / Math.cos(Math.PI / 8) - 0.25); strip(put(lv.xc - e, y, lv.zc - (e - n) / 2), put(lv.xc + n, y, lv.zc - (e - n) / 2), (e + n) / 2, true); strip(put(lv.xc - e, y, lv.zc), put(lv.xc + n, y, lv.zc), n, true); strip(P(X, inner), P(X, 0), 0.12, true) }
      if (o.id === 'loft' && t.link) { strip(put(lv.xc, y, lv.zc - lv.blind + 0.6), put(lv.xc, B, w.attic!.reach - 0.3), tight, true); strip(put(lv.xc, B, w.attic!.reach - 0.3), put(lv.xc, B, 0), 0.22, true) }
    }
  }
  if (!Object.keys(towers).length) missing.push('The walls of the west towers are too thick, or too thin, for a stair and its passages.')
  if (l.dome) { missing.push('The foot of the dome stands between the roofs, so no way leads from one arm to the next above the vaults.'); const { S, shelf } = l.dome, on = stopAt(list, { lo: [-S, g.wallTop - 0.2, -S], hi: [S, shelf, S] }); list.splice(0, list.length, ...on) }
  const climb = climbOf(l, w, vices, lv, towers), south = vices['south tower'] ?? Object.values(vices)[0]
  return { ways: list, holes: [], climb, steps: south?.steps ?? 0, missing }
}

/** The whole way up, for someone who wants to be led: by the south arm to the roof, over the vaults, and up a west tower. */
function climbOf(l: Plan, w: Ways, vices: Record<string, Vice>, lv: ReturnType<typeof towerLevels>, towers: Record<string, TowerStair>): Climb | null {
  const v = vices['south arm 1']; if (!v) return null
  const points: Vec3[] = [], stops: Stop[] = [], { tri, ledge, gutter, attic } = w, go = (...p: Vec3[]) => points.push(...p), stop = (id: StopId, yaw: number, pitch: number) => stops.push({ at: points.length - 1, id, yaw, pitch }), H = Math.PI / 2
  /** Up or down the stair between two of its doors. */
  const wind = (v: Vice, from: string, to: string) => {
    const u = (id: string) => v.knots[v.doors.findIndex(d => d.id === id) * 2].u + HALF_DOOR, a = u(from), b = u(to), n = Math.ceil(Math.abs(b - a) / 0.2), r = v.newel + (v.r - v.newel) * 0.58
    for (let i = 0; i <= n; i++) { const q = a + ((b - a) * i) / n, t = v.doors[0].to + v.sense * q; go([v.x + Math.cos(t) * r, heightAt(v, q), v.z + Math.sin(t) * r]) }
  }
  const x = v.x, z = v.z, S = l.south, has = (id: string) => v.doors.some(d => d.id === id); let at = 'floor'
  go([S - 2.6, 0, z], [S - 1.4, 0, z]); stop('door', -H, 0.25); go([S - 0.2, 0, z], [x - 0.5, 0, z])
  if (has('triforium')) {
    const zt = (tri!.c0 + tri!.c1) / 2, y = tri!.y; wind(v, at, 'triforium'); at = 'triforium'
    const out: Vec3[] = [[x, y, z - 0.6], [x, y, zt], [S - l.g.L * 0.5, y, zt]]; go(...out); stop('triforium', 0.25, 0.05); go(...[...out].reverse().slice(1))
  }
  if (has('ledge')) {
    const zl = w.xo + 0.4, y = ledge!.y; wind(v, at, 'ledge'); at = 'ledge'
    const out: Vec3[] = [[x - 0.6, y, z], [S + 0.45, y, z], [S + 0.45, y, zl], [S - 1.2, y, zl]]; go(...out); stop('ledge', H * 1.35, 0.08); go(...[...out].reverse().slice(1))
  }
  if (!has('roof')) return { points, stops }
  wind(v, at, 'roof'); go([x, w.head, z - 0.6])
  if (gutter) { const zg = (gutter.c0 + gutter.c1) / 2; go([x, w.head, zg], [S - 1.4, w.head, zg]); stop('gutter', Math.PI * 0.75, -0.12); go([S - 0.4, w.head, zg], [x, w.head, zg]) }
  if (!attic) return { points, stops }
  const B = attic.y, zin = attic.reach - HALF, m = (w.deck + 0.55) / 2 + 0.05
  go([x, w.head, zin], [S + 0.95, w.head, zin], [S, B, zin], [S - 0.55, B, zin], [S - 0.55, B, 0], [S - 2.6, B, 0]); stop('roof', H, 0.22)
  if (l.dome) { go([l.dome.S + 0.8, B, 0]); return { points, stops } }
  go([m, B, 0], [m, B, m * 0.6]); const c = wheelOf(l, w); stop('wheel', c ? Math.atan2(m - c.x, m * 0.6 - c.z) : 0.3, c ? 0.12 : -0.5); go([m, B, m], [0, B, m])
  const t = towers['south tower'], s = vices['south tower'], zb = l.west + lv.xc
  if (!t || !s || !t.link || !s.doors.some(d => d.id === 'loft')) { go([0, B, l.west - 1.2]); return { points, stops } }
  // From the bridge through the loft to the stair of the tower.
  const passage = (id: 'loft' | 'bells'): Vec3[] => {
    const o = s.doors.find(d => d.id === id)!, q = t.vice.doors.find(d => d.id === id)!, half = id === 'bells' ? lv.open : lv.blind, X = doorAt(half, t.off, t.R), rim = Math.min(t.off + HALF, (id === 'bells' ? lv.slim : lv.h) - 0.06), mid = (t.off - HALF + rim) / 2, along = Math.abs(q.to - Math.PI) < 1e-6
    const P = (a: number, b: number): Vec3 => (along ? [lv.zc + b, o.y, zb + a] : [lv.zc + a, o.y, zb + b]), inner = half - (id === 'bells' ? 0.24 : 0.6)
    return [P(X, id === 'bells' ? inner : 0), P(X, inner), P(X, mid), P(t.off - 0.5, mid)]
  }
  go([0, B, zb], [attic.reach - 0.3, B, zb], [lv.zc - lv.blind + 0.7, B, zb], [lv.zc, B, zb]); go(...passage('loft'))
  if (s.doors.some(d => d.id === 'bells')) { wind(s, 'loft', 'bells'); const q = passage('bells'); go(...[...q].reverse()); stop('bells', Math.atan2(q[0][0] - lv.zc, q[0][2] - zb), 0.3); go(...q); wind(s, 'bells', 'top') } else wind(s, 'loft', 'top')
  const r = (drumOf(lv.slim) + 0.24 + Math.max(drumOf(lv.slim) + 0.29, lv.slim - 0.44)) / 2, y = lv.top
  for (let i = 0; i <= 14; i++) { const a = Math.PI / 4 + (i / 14) * Math.PI * 1.25; go([lv.zc + Math.cos(a) * r, y, zb + Math.sin(a) * r]) }
  stop('top', Math.PI * 0.14, -0.3)
  return { points, stops }
}
export type { Run }

/** A thing set down in the church, from the lowest corner to the highest. */
export interface Bulk { lo: Vec3; hi: Vec3 }
/** Ends every passage at something that fills it, and takes it up again on the far side. */
export function stopAt(list: Stretch[], { lo, hi }: Bulk): Stretch[] {
  return list.flatMap((w): Stretch[] => {
    if (w.k !== 'strip') return [w]
    // The part of the line that a body at least 0.3 m wide each way, from the knee to the crown, could not pass.
    let t0 = 0, t1 = 1
    for (const [k, less, more] of [[0, 0.3, 0.3], [1, 1.8, -0.4], [2, 0.3, 0.3]]) {
      const a = w.a[k], d = w.b[k] - a, x = lo[k] - less, y = hi[k] + more
      if (Math.abs(d) < 1e-6) { if (a <= x || a >= y) return [w] } else { t0 = Math.max(t0, Math.min((x - a) / d, (y - a) / d)); t1 = Math.min(t1, Math.max((x - a) / d, (y - a) / d)) }
    }
    if (t0 >= t1) return [w]
    const on = (t: number) => [0, 1, 2].map(k => w.a[k] + (w.b[k] - w.a[k]) * t) as Vec3
    return [...(t0 > 0 ? [{ ...w, b: on(t0) }] : []), ...(t1 < 1 ? [{ ...w, a: on(t1) }] : [])]
  })
}
