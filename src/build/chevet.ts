import * as THREE from 'three'
import { archY, vaultY } from '../model/params'
import { both, low, NONE, saint, tomb, TOMB, wallWith, type Wall, type Work } from '../chapels/fit'
import { walled, type Yard } from './front'
import type { P2, Vec3 } from './mesh'
import { addWindow, lift, shaft, vaultCell } from './pieces'
import { carvedOf, stemOf, sweepRib, webUv } from '../masonry/stones'
import { archPoints, opening, planTracery, rollProfile, type TraceryPlan } from './shapes'

const turn = (a: number, x = 0) => new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, 0)

/**
 * One gore of a half-dome of webs between two ribs that meet at the keystone. Built with the keystone over the origin,
 * its middle along +x, and half-angle `half`; `r` is the distance to the corners.
 */
function gore({ d, p, coarse }: Yard, r: number, half: number, spring: number, rise: number, thick: number, part: 'vault' | 'chapel') {
  const b = p.get(part, 'web'), wide = r * Math.sin(half), lip = Math.min(rise, wide * 3.2), at = (u: number, v: number, up: number): Vec3 => {
    const s = Math.max(1e-3, Math.sin((u * Math.PI) / 2)), t = Math.sin((v - 0.5) * Math.PI), x = s * r * Math.cos(half), z = t * x * Math.tan(half)
    const rib = archY(r, rise, s * r), g = archY(wide, lip, Math.abs(t) * wide) / lip
    return [x, spring + rib + (rise - rib) * g + up, z]
  }
  // The girth of the web from its ridge, where the courses are set out.
  const way = coarse ? undefined : d.masonry?.webs, girth = (x: number, share: number) => { const u = Math.asin(Math.min(1, x / r)) / (Math.PI / 2); let sum = 0, was = at(u, 0.5, 0); for (let i = 1; i <= 10; i++) { const q = at(u, 0.5 + Math.asin((share * i) / 10) / Math.PI, 0); sum += Math.hypot(q[1] - was[1], q[2] - was[2]); was = q } return sum }
  const laid = way && webUv(way, r, wide, girth), uv = (u: number, v: number): P2 => (laid ? laid(Math.max(1e-3, Math.sin((u * Math.PI) / 2)) * r, Math.sin((v - 0.5) * Math.PI)) : [Math.sin((u * Math.PI) / 2) * r, (v - 0.5) * wide * 2.4])
  b.surface(coarse ? 4 : 16, coarse ? 4 : 12, (u, v) => at(u, v, 0), uv, false)
  if (!coarse) b.surface(8, 6, (u, v) => at(u, v, thick), uv, true)
}

/** A side wall of a chapel: a tomb in the north one where there is room, and otherwise a saint above the arcade. */
function sideWall(y: Yard, w: Wall, south: boolean, top: number): Work {
  const fit = y.fit!
  return !south && fit.tomb === 'yes' && w.z1 - w.z0 >= TOMB ? tomb(y, fit, w, top) : both(low(y, fit, w, 'plain'), saint(y, fit, w, top))
}

/** Everything between two piers of the round east end: the high vault, the walk behind the altar, and a chapel. */
export function wedge(y: Yard, seen?: (window: TraceryPlan) => void) {
  const { d, l, p, coarse, niches } = y, g = l.g, q = l.apseBay, tan = Math.tan(l.half), seg = coarse ? 4 : 14
  gore(y, g.va, l.half, g.spring, g.vaultRise, g.web, 'vault')
  // ---- The walk round the altar: bays that widen as they go out.
  const xi = q.a + q.tw / 2, ah = q.aisleHalf, ax = xi + ah + 0.05, vb = ax * tan, spr = g.arcadeTop - g.aisleRise - 0.25, warp = (x: number, z: number): [number, number] => [x, (z / vb) * (ax + x) * tan]
  const web = p.get('aisle', 'web'), ribs = p.get('aisle', 'dressed'), rib = Math.min(0.26, g.rib * 0.75), Y = (x: number, z: number) => spr + vaultY(ah, vb, g.aisleRise, x, z)
  vaultCell(web, web, ah, vb, ax, Y, 0.2, coarse, warp, 0, d.masonry?.webs)
  const diag = Math.hypot(ah, vb)
  if (!coarse) {
    for (const s of [1, -1]) {
      const path: Vec3[] = []
      for (let i = -20; i <= 20; i++) { const t = Math.sin((i / 20) * (Math.PI / 2)), [x, z] = warp(ah * t, s * vb * t); path.push([ax + x, spr + archY(diag, g.aisleRise, t * diag), z]) }
      sweepRib(p, 'aisle', d, path, [s * vb, 0, -ah], rib * 0.45, rib)
    }
    ribs.lathe([[0, spr + g.aisleRise - rib * 1.3], [rib * 0.8, spr + g.aisleRise - rib * 1.1], [rib, spr + g.aisleRise - rib * 0.4], [rib * 0.9, spr + g.aisleRise]], ax, 0, 14)
  }
  const aTop = g.arcadeTop + 0.6, rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55), ring = l.ring, hw = l.ringHalf, wall = p.get('aisle', 'wall')
  /** Lead between two distances from the middle, sloping. */
  const lead = (x0: number, y0: number, x1: number, y1: number) => {
    const b = p.get('roof', 'lead'), a = x0 * tan, c = x1 * tan
    b.quad([x0, y0, a], [x0, y0, -a], [x1, y1, -c], [x1, y1, c]); b.quad([x1, y1 - 0.25, c], [x1, y1 - 0.25, -c], [x0, y0 - 0.25, -a], [x0, y0 - 0.25, a])
  }
  lead(ring + 0.7, aTop, xi, rl); if (!d.heights) lead(xi + 0.05, g.wallTop + 0.15, 0.02, g.wallTop + 0.15 + g.roofRise)
  const bar = 0.11 + 0.17 * d.tracery, side: P2[] = [[-hw - 0.1, 0], [hw + 0.1, 0], [hw + 0.1, aTop], [-hw - 0.1, aTop]]
  if (!l.chapels) {
    const h = Math.max(0.35, (hw - 0.75) * 0.84), sill = Math.min(2.6, g.arcadeTop * 0.22), t = planTracery(h, sill, Math.max(sill + 0.6, spr + g.aisleRise - 0.7 - h * d.windowRise), Math.max(1, d.windowRise), Math.min(2, d.lights), Math.min(6, d.foils), bar * 0.85)
    wall.slab(walled(side, [opening(t.half, t.sill, t.spring, t.rise, seg)]), ring - 0.55, ring + 0.55, 0, 1)
    seen?.(t); addWindow(p, t, ring, ring - 0.55, { pane: 'chapel', bar: d.barRoll, coarse })
    return
  }
  // ---- Its chapel
  const w = l.open - 0.1, top = spr + g.aisleRise - 0.4, rise = Math.min(w * 1.5, (top - 1) * 0.6), sp = top - rise, mouth = archPoints(w, rise, sp, seg)
  wall.slab(walled([[-hw - 0.1, 0], [-w, 0], ...mouth, [w, 0], [hw + 0.1, 0], [hw + 0.1, aTop], [-hw - 0.1, aTop]], []), ring - 0.55, ring + 0.55, 0, 1)
  const cut = p.get('chapel', 'dressed')
  if (!coarse) for (const x of [ring - 0.55, ring + 0.55]) cut.sweep(lift([[-w, 0.9], ...archPoints(w, rise, sp, 14), [w, 0.9]], x), [1, 0, 0], rollProfile(0.13, 6))
  const n = 5, R = l.chapelR, fan = Math.PI / (2 * n), xs = ring + 0.55 + l.straight, bays = y.bays ?? 0, long = l.lady.bay, xc = xs + bays * long, thick = 0.85, cap = R * Math.cos(fan), hs = R * Math.sin(fan), vr = Math.min(R * 1.45, rise + 0.5), vs = top + 0.12 - vr
  const wh = Math.max(0.28, hs - 0.24), sill = 1.9, t = planTracery(wh, sill, Math.max(sill + 0.5, top - 0.5 - wh * 1.6), 1.6, wh > 0.75 ? 2 : 1, 4, bar * 0.7), eave = aTop - 0.5
  seen?.(t)
  /** A buttress with its shaft within, and the rib that springs from it to the crown. */
  const pier = () => {
    const b = p.get('chapel', 'wall'), c = p.get('chapel', 'dressed')
    b.box([R - 0.08, 0, -0.3], [R + 1.35, eave - 1.2, 0.3]); c.frustum([R + 0.7, 0], [0.7, 0.34], eave - 1.2, [0.2, 0.3], eave + 0.2, [R + 0.45, 0])
    if (coarse) return
    shaft(p.get('chapel', carvedOf(d, 'dressed')), 0.095, 0.3, vs, R - 0.12, 0, { base: 0.22, cap: 0.32, seg: 10, leaves: 5, carving: d, body: stemOf(p, 'chapel', d) })
    const path: Vec3[] = []; for (let j = 0; j <= 14; j++) { const s = Math.sin((j / 14) * (Math.PI / 2)) * R; path.push([s, vs + archY(R, vr, s), 0]) }
    sweepRib(p, 'chapel', d, path, [0, 0, -1], 0.085, 0.2)
  }
  p.from(turn(0, xc), () => {
    for (let i = 0; i < n; i++) p.from(turn(-Math.PI / 2 + fan * (2 * i + 1)), () => {
      const hole = opening(wh, t.sill, t.spring, t.rise, seg)
      // The basins are south of the altar, and the cupboard faces them.
      if (y.fit) { const w: Wall = { at: new THREE.Matrix4().makeTranslation(cap, 0, 0), z0: 0.17 - hs, z1: hs - 0.17, thick }; wallWith(y, 'chapel', w, -hs - 0.02, hs + 0.02, eave, low(y, y.fit, w, i === 1 ? 'piscina' : i === n - 2 ? 'aumbry' : 'plain'), [hole]) }
      else p.get('chapel', 'wall').slab(walled([[-hs - 0.02, 0], [hs + 0.02, 0], [hs + 0.02, eave], [-hs - 0.02, eave]], [hole]), cap, cap + thick, 0, 1)
      addWindow(p, t, cap + thick * 0.5, cap, { pane: 'chapel', turn: i, bar: d.barRoll, coarse })
      gore(y, R, fan, vs, vr, 0.18, 'chapel')
      const b = p.get('roof', 'lead'), e = cap + thick + 0.15, z = e * Math.tan(fan) + 0.05
      b.quad([e, eave, z], [e, eave, -z], [0, eave + R * 0.95, 0], [0, eave + R * 0.95, 0])
    })
    for (let i = 0; i <= n; i++) p.from(turn(-Math.PI / 2 + fan * 2 * i), pier)
    if (!coarse) p.get('chapel', 'dressed').lathe([[0, vs + vr - 0.28], [0.2, vs + vr - 0.24], [0.24, vs + vr - 0.08], [0.2, vs + vr + 0.02]], 0, 0, 12)
  })
  // A longer Lady chapel: square bays under crossed ribs, each with two windows to a side.
  for (let j = 0; j < bays; j++) {
    const xb = xs + (j + 0.5) * long, web = p.get('chapel', 'web'), ribs = p.get('chapel', 'dressed'), dg = Math.hypot(long / 2, R)
    vaultCell(web, web, long / 2, R, xb, (x, z) => vs + vaultY(long / 2, R, vr, x, z), 0.18, coarse, undefined, 0, d.masonry?.webs)
    if (!coarse) {
      for (const s of [1, -1]) sweepRib(p, 'chapel', d, Array.from({ length: 41 }, (_, i) => { const t = Math.sin(((i - 20) / 20) * (Math.PI / 2)); return [xb + (long / 2) * t, vs + archY(dg, vr, t * dg), s * R * t] as Vec3 }), [s * R, 0, -long / 2], 0.085, 0.2)
      ribs.lathe([[0, vs + vr - 0.28], [0.2, vs + vr - 0.24], [0.24, vs + vr - 0.08], [0.2, vs + vr + 0.02]], xb, 0, 12)
    }
    for (const k of [1, -1]) {
      const at = turn(-k * Math.PI / 2).setPosition(xb, 0, k * R), w: Wall = { at, z0: 0.2 - long / 2, z1: long / 2 - 0.2, thick, side: k > 0 ? 'south' : 'north' }, holes = [-long / 4, long / 4].map(c => opening(wh, t.sill, t.spring, t.rise, seg).map(([z, v]) => [z + c, v] as P2))
      wallWith(y, 'chapel', w, -long / 2, long / 2, eave, y.fit ? low(y, y.fit, w, 'plain') : NONE, holes)
      p.from(at, () => { for (const [i, c] of [-long / 4, long / 4].entries()) p.from(new THREE.Matrix4().makeTranslation(0, 0, c), () => addWindow(p, t, thick * 0.5, 0, { pane: 'chapel', turn: j * 2 + i + (k > 0 ? 1 : 3), bar: d.barRoll, coarse })) })
      p.from(turn(-k * Math.PI / 2).setPosition(xs + j * long, 0, 0), pier)
    }
  }
  // The straight part between the walk and the round.
  if (l.straight > 0.05) {
    const x0 = ring + 0.5
    for (const k of [1, -1]) {
      if (!y.fit) { wall.box([x0, 0, Math.min(k * R, k * (R + thick))], [xs, eave, Math.max(k * R, k * (R + thick))]); continue }
      const long = xs - x0, at = turn(-k * Math.PI / 2).setPosition((x0 + xs) / 2, 0, k * R), rim = (end: number) => (k > 0 ? -end : end), ends = [rim(-long / 2 + 0.2), rim(long / 2 - 0.17)], w: Wall = { at, z0: Math.min(...ends), z1: Math.max(...ends), thick, side: k > 0 ? 'south' : 'north' }
      wallWith(y, 'chapel', w, -long / 2, long / 2, eave, sideWall(y, w, k > 0, vs))
    }
    p.get('chapel', 'web').surface(2, coarse ? 8 : 24, (u, v) => { const z = Math.sin((v - 0.5) * Math.PI) * R; return [x0 + (xs - x0) * u, vs + archY(R, vr, z), z] }, (u, v) => [u * (xs - x0), v * R * 2.4])
  }
  const b = p.get('roof', 'lead'), ridge = eave + R * 0.95, e = R + thick + 0.15, xr = ring - 0.4
  for (const k of [1, -1]) { const f: Vec3[] = [[xr, eave, k * e], [xc, eave, k * e], [xc, ridge, 0], [xr, ridge, 0]]; if (k > 0) b.quad(f[0], f[1], f[2], f[3]); else b.quad(f[1], f[0], f[3], f[2]) }
  // An altar for the chapel's saint.
  const ax0 = xc + cap - 1.05
  p.get('fitting', 'dressed').box([ax0 - 0.35, 0.16, -0.75], [ax0 + 0.35, 1.05, 0.75]); p.get('fitting', 'dressed').box([ax0 - 0.95, 0, -1.15], [ax0 + 0.9, 0.16, 1.15])
  if (coarse) return
  p.get('fitting', 'dressed').box([ax0 - 0.42, 1.05, -0.86], [ax0 + 0.4, 1.17, 0.86]); p.get('fitting', 'linen').box([ax0 - 0.43, 0.98, -0.6], [ax0 + 0.3, 1.185, 0.6])
  niches.push({ x: ax0 + 0.18, y: 1.18, z: 0, turn: Math.PI, height: 1.15, role: 'altar' })
  for (const k of [1, -1]) { p.get('fitting', 'gold').lathe([[0.09, 1.19], [0.03, 1.24], [0.022, 1.5], [0.06, 1.53], [0.02, 1.55]], ax0 - 0.05, k * 0.55, 8); p.get('fitting', 'wax').lathe([[0.022, 1.55], [0.02, 1.8], [0, 1.8]], ax0 - 0.05, k * 0.55, 6); p.get('fitting', 'flame').lathe([[0, 1.8], [0.016, 1.83], [0.02, 1.86], [0, 1.94]], ax0 - 0.05, k * 0.55, 6) }
}
