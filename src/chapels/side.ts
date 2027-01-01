import * as THREE from 'three'
import { walled, type Yard } from '../build/front'
import type { P2, Vec3 } from '../build/mesh'
import { addWindow, lift, shaft, vaultCell } from '../build/pieces'
import { sweepRib } from '../masonry/stones'
import { archPoints, opening, planTracery, rollProfile, type TraceryPlan } from '../build/shapes'
import { archY, vaultY, type BayDesign, type Dims } from '../model/params'
import type { Beside } from './beside'
import { SKIN } from './beside'
import { both, DADO, headOf, low, riseOf, saint, wallWith, type Wall } from './fit'

/** Levels and widths of a chapel between two buttresses, all taken from the aisle it opens from. */
export function shapeBeside(d: BayDesign, g: Dims, b: Beside) {
  const top = g.arcadeTop - 0.25, eave = g.arcadeTop + 0.1, rise = Math.min(b.half * 1.45, (top - 1) * 0.6), mouth = b.half - 0.1, crown = top - 0.35, mouthRise = Math.min(mouth * 1.4, crown * 0.6)
  const bar = 0.11 + 0.17 * d.tracery, ratio = Math.max(1, d.windowRise), sill = Math.max(DADO + 0.35, Math.min(2.6, g.arcadeTop * 0.22)), h = Math.max(0.35, Math.min(b.half - 0.42, (g.L / 2) * d.windowWidth * 0.86))
  const window: TraceryPlan = planTracery(h, sill, Math.max(sill + 0.6, top - 0.55 - h * ratio), ratio, Math.min(4, d.lights), Math.min(6, d.foils), bar * 0.85)
  return { top, eave, rise, spring: top - rise, mouth, mouthRise, mouthSpring: crown - mouthRise, window }
}

const facing = (a: number, x: number, z: number) => new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z)

/**
 * A chapel between two buttresses, laid in the space of its aisle bay: x runs outwards and the pier lines are at half a bay to
 * either side. `east` says which way along z the sun rises, since the two sides of the church are turned about.
 */
export function sideChapel(y: Yard, east: 1 | -1) {
  const { d, l, p, coarse } = y, g = l.g, b = l.beside!, fit = y.fit!, s = shapeBeside(d, g, b), hb = g.L / 2, xm = (b.x0 + b.x1) / 2, dh = (b.x1 - b.x0) / 2, seg = coarse ? 3 : 16, ox = g.outer - g.outerWall / 2, back = b.x1 + 0.7
  const cut = p.get('chapel', 'dressed')

  // ---- The old outer wall, opened from pier to pier
  const arch = archPoints(s.mouth, s.mouthRise, s.mouthSpring, seg), jamb: P2[] = [[-s.mouth, 0], ...arch, [s.mouth, 0]]
  p.get('aisle', 'wall').slab(walled([[-hb, 0], ...jamb, [hb, 0], [hb, g.arcadeTop + 0.6], [-hb, g.arcadeTop + 0.6]], []), ox, b.x0, 0, 1)
  if (!coarse) for (const [x, e] of [[ox, -1], [b.x0, 1]] as const) {
    cut.sweep(lift(archPoints(s.mouth, s.mouthRise, s.mouthSpring, 16), x), [1, 0, 0], rollProfile(0.13, 7)); cut.sweep(lift(archPoints(s.mouth + 0.2, s.mouthRise + 0.2, s.mouthSpring, 16), x), [1, 0, 0], rollProfile(0.06, 6))
    for (const k of [1, -1]) shaft(cut, 0.1, 0, s.mouthSpring, x + e * 0.02, k * s.mouth, { base: 0.26, cap: 0.36, seg: 10, leaves: 6, carving: d })
  }

  // ---- Its walls: the altar to the east, two saints to the west, and the window between the buttresses
  const thick = SKIN + 0.28, bare = dh - 0.2, E: Wall = { at: facing((-east * Math.PI) / 2, xm, east * b.half), z0: -bare, z1: bare, thick }, W: Wall = { at: facing((east * Math.PI) / 2, xm, -east * b.half), z0: -bare, z1: bare, thick }, O: Wall = { at: facing(0, b.x1, 0), z0: 0.2 - b.half, z1: b.half - 0.2, thick: 0.7 }
  const table = Math.min(0.8, bare - 0.62), patron = { ...fit, foot: Math.max(2.35, fit.foot) }, n0 = y.niches.length
  // Along the east wall z runs south, so the basin is on the right hand of whoever faces the altar, and the cupboard on the left.
  const over = saint(y, patron, { ...E, side: 'east' }, s.spring), stands = y.niches.length > n0
  if (stands) y.niches[n0].role = 'altar'
  wallWith(y, 'chapel', E, -dh - 0.02, dh + 0.02, s.eave, both(over, low(y, fit, { ...E, z0: table + 0.1 }, 'piscina'), low(y, fit, { ...E, z1: -table - 0.1 }, 'aumbry')))
  const pair = [-1, 1].map(k => saint(y, fit, { ...W, side: 'west', z0: k < 0 ? -bare : 0, z1: k < 0 ? 0 : bare }, s.spring))
  wallWith(y, 'chapel', W, -dh - 0.02, dh + 0.02, s.eave, both(low(y, fit, W, 'plain'), ...pair))
  wallWith(y, 'chapel', O, -hb, hb, s.eave, low(y, fit, O, 'plain'), [opening(s.window.half, s.window.sill, s.window.spring, s.window.rise, seg)])
  // Solid stone from there to the middle of the buttress.
  for (const w of [E, W]) p.from(w.at, () => p.get('chapel', 'wall').box([thick - 0.01, 0, -dh], [hb - b.half, s.eave, dh + 0.7]))
  addWindow(p, s.window, b.x1 + 0.36, b.x1, { pane: 'beside', part: 'chapel', bar: d.barRoll, coarse })

  // ---- Four webs on crossed ribs
  const web = p.get('chapel', 'web'), Y = (x: number, z: number) => s.spring + vaultY(dh, b.half, s.rise, x, z), diag = Math.hypot(dh, b.half), rib = Math.min(0.22, g.rib * 0.6)
  vaultCell(web, web, dh, b.half, xm, Y, 0.18, coarse, undefined, 0, d.masonry?.webs)
  if (!coarse) {
    for (const k of [1, -1]) sweepRib(p, 'chapel', d, Array.from({ length: 41 }, (_, i) => { const t = Math.sin(((i - 20) / 20) * (Math.PI / 2)); return [xm + dh * t, s.spring + archY(diag, s.rise, t * diag), k * b.half * t] as Vec3 }), [k * b.half, 0, -dh], rib * 0.45, rib)
    cut.lathe([[0, s.top - rib * 1.4], [rib * 0.8, s.top - rib * 1.2], [rib * 1.1, s.top - rib * 0.5], [rib, s.top]], xm, 0, 14)
    for (const i of [1, -1]) for (const k of [1, -1]) shaft(cut, 0.09, 0, s.spring, xm + i * (dh - 0.1), k * (b.half - 0.1), { base: 0.24, cap: 0.32, seg: 10, leaves: 5, carving: d })
  }

  // ---- Outside: a plinth, a cornice, and lead that carries on from the aisle's roof
  const clear = hb - g.bw / 2
  cut.frustum([back + 0.05, 0], [0.07, clear], 0, [0.07, clear], 0.95); cut.frustum([back + 0.05, 0], [0.07, clear], 0.95, [0.01, clear], 1.12)
  const lead = p.get('roof', 'lead'), y0 = g.arcadeTop + 0.56, x2 = back + 0.22
  lead.quad([x2, s.eave + 0.12, hb], [x2, s.eave + 0.12, -hb], [b.x0 - 0.02, y0, -hb], [b.x0 - 0.02, y0, hb]); lead.quad([b.x0, y0 - 0.12, hb], [b.x0, y0 - 0.12, -hb], [x2, s.eave, -hb], [x2, s.eave, hb])
  for (const k of [1, -1]) { const q: Vec3[] = [[b.x0, s.eave - 0.3, k * hb], [x2, s.eave, k * hb], [x2, s.eave + 0.12, k * hb], [b.x0, y0, k * hb]]; if (k > 0) lead.quad(q[1], q[0], q[3], q[2]); else lead.quad(q[0], q[1], q[2], q[3]) }
  lead.quad([x2, s.eave, hb], [x2, s.eave, -hb], [x2, s.eave + 0.12, -hb], [x2, s.eave + 0.12, hb])
  if (!coarse) {
    cut.sweep([[back, s.eave - 0.12, -hb], [back, s.eave - 0.12, hb]], [0, 1, 0], [[-0.18, 0], [-0.1, 0.07], [0.02, 0.15], [0.12, 0.17], [0.12, 0]])
    cut.sweep(lift(archPoints(s.window.half + 0.2, s.window.rise + 0.2, s.window.spring, 16), back), [1, 0, 0], rollProfile(0.08, 6))
  }

  // ---- The altar, its carved back, and the floor
  p.get('floor', 'paving').quad([g.outer, 0.002, b.half + 0.05], [b.x1 + 0.05, 0.002, b.half + 0.05], [b.x1 + 0.05, 0.002, -b.half - 0.05], [g.outer, 0.002, -b.half - 0.05])
  p.from(E.at, () => {
    const t = p.get('fitting', 'dressed'), w = table
    t.box([-1.75, 0, -w - 0.12], [-0.02, 0.16, w + 0.12]); t.box([-0.82, 0.16, 0.08 - w], [-0.12, 1.05, w - 0.08])
    if (coarse) return
    t.box([-0.88, 1.05, -w], [-0.06, 1.16, w]); p.get('fitting', 'linen').box([-0.89, 0.97, 0.22 - w], [-0.2, 1.175, w - 0.22])
    // Five small arches over a gilded ground.
    const n = 5, q = (2 * w - 0.1) / n, a = q * 0.4, foot = 1.24, sp = 1.66 - riseOf(fit.head, a), z = (i: number) => 0.05 - w + q * (i + 0.5)
    t.box([-0.12, 1.16, -w], [0.01, 1.82, w]); p.get('fitting', 'gold').box([-0.13, 1.2, 0.05 - w], [-0.12, 1.76, w - 0.05])
    t.slab(walled([[-w, 1.16], [w, 1.16], [w, 1.82], [-w, 1.82]], Array.from({ length: n }, (_, i) => [[z(i) - a, foot], ...headOf(fit.head, a, sp, z(i), 5), [z(i) + a, foot]] as P2[])), -0.19, -0.13, 0, 1)
    t.box([-0.23, 1.82, -w - 0.03], [0.01, 1.88, w + 0.03])
    for (const k of [1, -1]) { const c = k * (w - 0.2); p.get('fitting', 'gold').lathe([[0.09, 1.18], [0.03, 1.23], [0.022, 1.45], [0.06, 1.48], [0.02, 1.5]], -0.5, c, 8); p.get('fitting', 'wax').lathe([[0.022, 1.5], [0.02, 1.75], [0, 1.75]], -0.5, c, 6); p.get('fitting', 'flame').lathe([[0, 1.75], [0.016, 1.78], [0.02, 1.81], [0, 1.89]], -0.5, c, 6) }
  })
  // Without a niche over it, the patron stands on the altar.
  if (!stands) { const m = E.at.clone().multiply(facing(Math.PI, -0.4, 0)), e = m.elements; y.niches.push({ x: e[12], y: 1.18, z: e[14], turn: Math.atan2(-e[2], e[0]), height: 1.1, role: 'altar', wall: 'east' }) }
}
