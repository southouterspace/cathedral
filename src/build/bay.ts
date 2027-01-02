import * as THREE from 'three'
import { archY, derive, m, vaultY, type BayDesign, type Dims } from '../model/params'
import { lay } from '../model/plan'
import { coreIn, courses, cutAt, isFluted, radiusAt, strips } from '../model/shaft'
import { cutSlab } from '../heights/cut'
import { ways } from '../heights/plan'
import { HEAD as HEAD_ROOM } from '../heights/vice'
import { widthOf } from '../masonry/profile'
import { hanging, carvedOf, cutOf, cutTo, endToEnd, inStep, isLaid, ringUv, shaftOf, stemOf, stringOf, sweepRib, voussoirs, wholeOf } from '../masonry/stones'
import { buttressStages, flyerSoffit } from '../structure/analyse'
import { bend, bentX, strain, swell, waveOf } from '../wave/wave'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import { addWindow, atticBase, blindTracery, capital, lift, Pieces, shaft, vaultCell, type Piece } from './pieces'
import { archPoints, ccw, foil, opening, planTracery, poly, ribProfile, rollProfile, type TraceryPlan } from './shapes'

export interface Bay {
  dims: Dims
  /** Pier, shafts and cross ribs. Repeats at every pier line, on one side. */
  frame: Piece[]
  /** With ways to the heights: the shafts on the outer wall that catch the aisle's arches, from the floor, and from a corbel over the doors of the towers. */
  respond: Piece[]
  corbelled: Piece[]
  /** The arches that lean on the wall there, and the mass they land on. */
  flyer: Piece[]
  buttress: Piece[]
  /** Arcade, gallery and high window. Repeats in every bay, on one side. */
  panel: Piece[]
  /** The aisle beside it, with its outer wall. */
  aisle: Piece[]
  floor: Piece[]
  /** Repeats in every bay, across the nave. */
  centre: Piece[]
  /** Closes the nave at either end, so that all light comes through glass. Built facing -x, spanning z. */
  end: Piece[]
  window: TraceryPlan
  aisleWindow: TraceryPlan
  endWindow: TraceryPlan
  /** Lays the vault and the roof of the aisle alone, for a bay whose outer wall opens into a chapel. */
  cover: (p: Pieces) => void
  /** For each choice, the outline of what it shapes, so that it can be pointed out. */
  traces: Traces
}
/** Paths in the space of one set of pieces. */
/** A line that shows what a choice shapes. `whole` lines are drawn once, about the crossing. */
export interface Trace { set: 'frame' | 'flyer' | 'buttress' | 'panel' | 'aisle' | 'aisle 1' | 'centre' | 'whole'; path: Vec3[] }
export type Traces = Partial<Record<keyof BayDesign, Trace[]>>

/** A bay that differs from its neighbours: other sizes, no glass in its high window, or no roof of its own. */
export interface Variant { dims?: Dims; blind?: boolean; roofless?: boolean; /** Keeps the wall of its aisle straight, whatever wave the others have. */ straight?: boolean; /** Lays the wave out from the other end of the bay. */ flip?: boolean; pane?: string; /** The bay beside the crossing, whose high passages turn the corner. */ corner?: boolean }

/** Where the high window stands in its bay. Its head must stay under the wall rib. */
export function highWindow(d: BayDesign, g: Dims) {
  const hb = g.L / 2, wr = Math.min(0.2, Math.min(m(d.shaftDiameter) / 2, (g.D / 2) * 0.45) * 0.75)
  const wh = Math.max(0.4, Math.min(hb - wr * 5.2, hb * d.windowWidth))
  const sill = g.triTop + 0.7
  const ratio = Math.max(1, d.windowRise)
  let wspring = g.H - 0.75 - wh * ratio
  for (let k = 0; k < 40 && archPoints(wh, wh * ratio, wspring, 12).some(([s, y]) => y > g.spring + vaultY(g.va, g.vb, g.vaultRise, g.va, s) - 0.35 && y > g.spring); k++) wspring -= 0.2
  wspring = Math.max(sill + 0.8, wspring)
  return { wh, sill, wspring, ratio }
}
export const barOf = (d: BayDesign) => 0.11 + 0.17 * d.tracery

/** `coarse` gives the same masses in few triangles, for the double that gathers bounced light. */
export function buildBay(d: BayDesign, coarse = false, variant: Variant = {}): Bay {
  const ARC = coarse ? 4 : 18, HEAD = coarse ? 3 : 16
  const g = variant.dims ?? derive(d)
  const frame = new Pieces(), panel = new Pieces(), centre = new Pieces(), aisle = new Pieces(), flyers = new Pieces(), mass = new Pieces(), floor = new Pieces()
  const xi = g.a - g.tw / 2, xo = g.a + g.tw / 2, hb = g.L / 2
  const high = d.heights ? ways(d, lay(d)) : null
  const traces: Traces = {}
  const note = (keys: (keyof BayDesign)[], set: Trace['set'], ...paths: Vec3[][]) => { if (!coarse) for (const k of keys) (traces[k] ??= []).push(...paths.map(path => ({ set, path }))) }
  const ring = (R: number, y: number, x = 0, z = 0): Vec3[] => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * R, y, z + Math.sin((i / 24) * Math.PI * 2) * R])
  const loop = (...p: Vec3[]): Vec3[] => [...p, p[0]]

  // ---- The whole bay ---------------------------------------------------------------------------
  note(['naveSpan'], 'frame', [[0, 0.05, 0], [g.a, 0.05, 0], [g.a, g.H, 0]])
  note(['aisleSpan'], 'frame', [[g.a, g.arcadeTop, 0], [g.a, 0.05, 0], [g.outer, 0.05, 0], [g.outer, g.arcadeTop, 0]])
  note(['bayLength'], 'panel', [[g.a, g.H, -hb], [g.a, 0.05, -hb], [g.a, 0.05, hb], [g.a, g.H, hb]])
  note(['vaultHeight'], 'centre', [[0, 0, 0], [0, g.H, 0]], [[-1, g.H, 0], [1, g.H, 0]])
  note(['arcadeShare'], 'panel', loop([xi, 0, -hb], [xi, g.arcadeTop, -hb], [xi, g.arcadeTop, hb], [xi, 0, hb]))
  note(['triforiumShare'], 'panel', loop([xi, g.arcadeTop, -hb], [xi, g.triTop, -hb], [xi, g.triTop, hb], [xi, g.arcadeTop, hb]))
  note(['wind'], 'panel', loop([xo, g.triTop, -hb], [xo, g.wallTop, -hb], [xo, g.wallTop, hb], [xo, g.triTop, hb]), loop([xo, g.wallTop, -hb], [0, g.wallTop + g.roofRise, -hb], [0, g.wallTop + g.roofRise, hb], [xo, g.wallTop, hb]))
  for (const [cx, w, l] of [[g.a, g.D * 0.8 * d.footingSpread, g.D * 0.8 * d.footingSpread], [g.outer + g.bd / 2, (g.bd / 2) * d.footingSpread, (g.bw / 2) * d.footingSpread]]) {
    const deep = Math.min(l, hb)
    note(['footingSpread', 'soil'], 'frame', loop([cx - w, 0, -deep], [cx + w, 0, -deep], [cx + w, 0, deep], [cx - w, 0, deep]))
  }
  note(['wallThickness'], 'frame', loop([xi, g.capital, 0], [xi, g.wallTop, 0], [xo, g.wallTop, 0], [xo, g.capital, 0]))

  // ---- Pier: core, attached shafts, capitals -------------------------------------------------
  const laid = isLaid(d), cut = cutOf(d), whole = wholeOf(d), pier = frame.get('pier', 'dressed'), carved = frame.get('pier', carvedOf(d, whole)), stem = frame.get('pier', shaftOf(d))
  const R = g.D / 2, r = Math.min(m(d.shaftDiameter) / 2, R * 0.45)
  // The core may draw in or swell on its way up. What stands on it stays as wide as the arches need.
  const core = coreIn(d), Rt = core.top, rp = Math.min(r, Rt * 0.45)
  const plinth = 0.45, capH = Math.min(1.25, Rt * 0.95) * d.capitalSize, foot = 0.5 * d.baseSize
  pier.frustum([g.a, 0], [R * 1.5, R * 1.5], 0, [R * 1.5, R * 1.5], plinth * 0.7)
  pier.frustum([g.a, 0], [R * 1.5, R * 1.5], plinth * 0.7, [R * 1.4, R * 1.4], plinth)
  const base = d.masonry?.stoneCarving ? carved : pier
  base.lathe(atticBase(R, plinth, foot), g.a, 0, 40)
  const y0 = plinth + foot, neck = g.capital - capH
  if (isFluted(core) && !coarse) pier.carve(courses(core, neck - y0).map(({ t, ends }) => ({ y: y0 + (neck - y0) * t, r: (a: number) => radiusAt(core, t) - cutAt(core, t, a, ends) })), strips(core), g.a, 0)
  else pier.lathe([[R, y0], [Rt, neck]], g.a, 0, 40)
  pier.bed(R, plinth + foot, g.a, 0, 40)
  capital(carved, Rt, g.capital - capH, capH, g.a, 0, 40, Math.round(d.leafCount), d)
  note(['leafRows', 'leafCount', 'leafCurl', 'capitalSize'], 'frame', ring(Rt * 1.62, g.capital, g.a), ring(Rt, neck, g.a))
  note(['baseSize'], 'frame', ring(R * 1.42, plinth, g.a), ring(R, plinth + foot, g.a))
  const rise = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]): Vec3[] => [[g.a + a * R, y0, b * R], [g.a + a * Rt, neck, b * Rt]])
  const scallop = (t: number): Vec3[] => Array.from({ length: 145 }, (_, i) => { const a = (i / 144) * Math.PI * 2, q = radiusAt(core, t) - cutAt(core, t, a); return [g.a + Math.cos(a) * q, y0 + (neck - y0) * t, Math.sin(a) * q] })
  note(['pierDiameter', 'pierTop'], 'frame', ring(R, plinth + 0.5, g.a), ring(Rt, neck, g.a), ...rise)
  note(['flutesFoot', 'fluteDepth'], 'frame', scallop(0.06), scallop(0.2)); note(['flutesTop', 'fluteDepth'], 'frame', scallop(0.8), scallop(0.94))
  const ns = Math.max(0, Math.round(d.pierShafts))
  for (let i = 0; i < ns; i++) {
    const a = (i / ns) * Math.PI * 2, q = R + rp * 0.35, qt = Rt + rp * 0.35, to: P2 = [g.a + Math.cos(a) * qt, Math.sin(a) * qt]
    shaft(carved, rp, plinth, g.capital, g.a + Math.cos(a) * q, Math.sin(a) * q, { to, cap: capH * 0.8 / d.capitalSize, seg: 16, carving: d, body: stem })
    note(['pierShafts', 'shaftDiameter'], 'frame', ring(rp, plinth + 0.3, g.a + Math.cos(a) * q, Math.sin(a) * q), ring(rp, g.capital - capH * 0.8, ...to), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]): Vec3[] => [[g.a + Math.cos(a) * q + u * rp, plinth + 0.3, Math.sin(a) * q + v * rp], [to[0] + u * rp, g.capital - capH * 0.8, to[1] + v * rp]]))
  }
  // Square block that gathers arches, wall and vault shafts above the capital.
  if (Rt === R) pier.box([g.a - R * 1.35, g.capital, -R * 1.35], [g.a + R * 1.35, g.capital + 0.28, R * 1.35])
  else { const low = Rt * 1.35, high = Math.max(low, Math.min(R * 1.35, Math.max(R * 0.97, g.tw / 2 + 0.05))); pier.frustum([g.a, 0], [low, low], g.capital, [high, high], g.capital + 0.28) }

  // Wall shafts that carry the high vault: one for each rib, falling to the pier capital.
  const wr = Math.min(0.2, r * 0.75), cap = 0.62
  const cluster: [number, number, number][] = [[xi - wr * 1.6, 0, wr * 1.45], [xi - wr * 0.8, wr * 2.3, wr], [xi - wr * 0.8, -wr * 2.3, wr], [xi - wr * 0.1, wr * 4.1, wr * 0.8], [xi - wr * 0.1, -wr * 4.1, wr * 0.8]]
  frame.get('wall', 'dressed').box([xi - 0.06, g.capital + 0.28, -wr * 5], [xi + 0.3, g.spring - 0.1, wr * 5])
  for (const [x, z, q] of cluster) shaft(carved, q, g.capital + 0.28, g.spring, x, z, { base: 0.3, cap, seg: 12, rings: [g.arcadeTop, g.triTop], leaves: 6, carving: d, body: stem })
  note(['ringSize'], 'frame', ...[g.arcadeTop, g.triTop].map(y => ring(wr * 2, y, xi - wr * 1.6)))
  pier.box([xi - wr * 4, g.spring, -wr * 6], [xi + 0.3, g.spring + 0.16, wr * 6])

  // Solid wall between the openings, at the pier line.
  // ---- Bay wall ------------------------------------------------------------------------------
  const wall = panel.get('wall', 'wall'), dressed = panel.get('wall', 'dressed'), arc = panel.get('arcade', cut)
  const arcSpring = g.capital + 0.28
  const orders = Math.max(1, Math.round(d.mouldings))
  note(['arcadeRise', 'mouldings'], 'panel', lift(archPoints(g.arcHalf, g.arcadeRise, arcSpring, ARC), xi))
  const step = Math.min(0.22, g.arcHalf * 0.09)
  const outerHalf = g.arcHalf, outerRise = g.arcadeRise, count = inStep(d, outerHalf, outerRise)
  const spandrel = (half: number, rise: number, top: number): THREE.Shape =>
    poly(new THREE.Shape(), ccw([[-hb, arcSpring], ...archPoints(half, rise, arcSpring, ARC), [hb, arcSpring], [hb, top], [-hb, top]]))
  // Recessed orders: the innermost is the narrowest.
  wall.slab(spandrel(outerHalf, outerRise, g.arcadeTop), xi, xo, 0, 1)
  for (let o = 1; o <= orders; o++) {
    const h = outerHalf - step * o, t = (g.tw / 2) * (1 - o / (orders + 1.2))
    if (h < 0.3) break
    note(['mouldings'], 'panel', lift(archPoints(h, outerRise - step * o, arcSpring, ARC), g.a - t))
    // The innermost order can carry the mason's own template. It is cut within its depth, so that the opening stays as wide.
    const last = o === orders || h - step < 0.3, drawn = last && !coarse ? d.masonry?.arch : null, deep = drawn ? Math.min(t / widthOf(drawn), step * 0.95) : 0
    const ring = ccw([...archPoints(h + deep, outerRise - step * o + deep, arcSpring, ARC), ...archPoints(outerHalf + 0.02, outerRise + 0.02, arcSpring, ARC).reverse()])
    arc.slab(poly(new THREE.Shape(), ring), g.a - t, g.a + t, 0, 1, ringUv(d, h, outerRise - step * o, arcSpring, count))
    if (drawn) { const path = lift(archPoints(h + deep, outerRise - step * o + deep, arcSpring, ARC), g.a); arc.sweep(path, [1, 0, 0], cutTo(drawn, deep), false, voussoirs(d, path, { count })) }
    else for (const s of [-1, 1]) { const path = lift(archPoints(h + step * 0.55, outerRise - step * (o - 0.55), arcSpring, ARC), g.a + s * t); arc.sweep(path, [1, 0, 0], rollProfile(step * 0.4), false, voussoirs(d, path, { count })) }
  }
  for (const x of [xi, xo]) { const path = lift(archPoints(outerHalf + 0.16, outerRise + 0.16, arcSpring, ARC), x); arc.sweep(path, [1, 0, 0], rollProfile(0.09), false, voussoirs(d, path, { size: 0.8, count })) }

  // String courses mark the storeys.
  if (d.stringSize > 0.05) for (const y of [g.arcadeTop, g.triTop]) { const path: Vec3[] = [[xi, y, -hb], [xi, y, hb]], own = d.masonry?.string; panel.get('wall', cut).sweep(path, [0, 1, 0], own ? stringOf(own, 0.3 * d.stringSize) : [[-0.13, 0], [-0.05, -0.12], [0.05, -0.16], [0.12, -0.16], [0.14, 0]].map(([a, b]) => [a * d.stringSize, -b * d.stringSize] as P2), false, endToEnd(d, path)) }
  note(['stringSize'], 'panel', ...[g.arcadeTop, g.triTop].map(y => [[xi - 0.16, y, -hb], [xi - 0.16, y, hb]] as Vec3[]))

  // ---- Triforium -----------------------------------------------------------------------------
  const tri = panel.get('triforium', 'dressed'), triH = g.triTop - g.arcadeTop
  const gal = Math.max(0.5, hb - Math.max(R * 0.7, wr * 5.4)), n = Math.max(1, Math.round(d.triforiumArches))
  const ty0 = g.arcadeTop + 0.16, ty1 = g.triTop - 0.35
  const hole = ccw([[-gal, ty0], [gal, ty0], [gal, ty1], [-gal, ty1]])
  const backDepth = Math.min(g.tw * 0.62, 1)
  const tw = poly(new THREE.Shape(), ccw([[-hb, g.arcadeTop], [hb, g.arcadeTop], [hb, g.triTop], [-hb, g.triTop]]))
  tw.holes.push(poly(new THREE.Path(), hole))
  const back = panel.get('triforium', 'wall'), way = !variant.roofless && high?.tri ? { ...high.tri, turn: high.turn } : null
  if (way && !coarse) {
    // The passage runs on behind the piers, from bay to bay.
    wall.slab(tw, xi, way.c0, 0, 1)
    back.quad([way.c0, ty0, hb], [way.c1, ty0, hb], [way.c1, ty0, -hb], [way.c0, ty0, -hb]); back.quad([way.c0, ty1, -hb], [way.c1, ty1, -hb], [way.c1, ty1, hb], [way.c0, ty1, hb])
    const s = way.turn - g.a - g.L / 2, doors = variant.corner ? [s, -s].map(c => ccw([[c - 0.4, ty0], [c + 0.4, ty0], [c + 0.4, Math.min(ty1, ty0 + 2.05)], [c - 0.4, Math.min(ty1, ty0 + 2.05)]])) : []
    cutSlab(back, [[-hb, g.arcadeTop], [hb, g.arcadeTop], [hb, g.triTop], [-hb, g.triTop]], { through: doors }, way.c1, xo)
  } else {
    wall.slab(tw, xi, xi + backDepth, 0, 1)
    back.box([xi + backDepth, g.arcadeTop, -hb], [xo, g.triTop, hb])
  }
  const w = gal / n, ah = w - 0.09, arise = Math.min(ah * Math.max(1, d.triforiumRise), (ty1 - ty0) * 0.55), aspring = ty1 - 0.22 - arise
  const plate = 0.2
  // Drawn as one outline so that the arches bite into its lower edge.
  const edge: P2[] = [[gal, aspring], [gal, ty1], [-gal, ty1], [-gal, aspring]]
  for (let i = 0; i < n; i++) {
    const c = -gal + w * (2 * i + 1), arch = archPoints(ah, arise, aspring, 9, c)
    edge.push(...arch); note(['triforiumRise'], 'panel', lift(arch, xi + 0.1)); note(['triforiumArches'], 'panel', lift([[c - ah, ty0], ...arch, [c + ah, ty0]], xi + 0.1))
  }
  tri.slab(poly(new THREE.Shape(), ccw(edge)), xi + 0.1, xi + 0.1 + plate, 0.025, 1)
  for (let i = 0; i < n; i++) tri.sweep(lift(archPoints(ah + 0.02, arise + 0.02, aspring, 9, -gal + w * (2 * i + 1)), xi + 0.1), [1, 0, 0], rollProfile(0.05, 6))
  for (let i = 0; i <= n; i++) {
    const z = -gal + w * 2 * i, q = Math.min(0.085, w * 0.2)
    shaft(tri, q, ty0, aspring, xi + 0.1 + plate / 2, Math.max(-gal + q, Math.min(gal - q, z)), { base: 0.16, cap: Math.min(0.34, triH * 0.1), seg: 10, leaves: 5, carving: d, body: stemOf(panel, 'triforium', d) })
  }

  // ---- Clerestory window ---------------------------------------------------------------------
  const { wh, sill, wspring, ratio } = highWindow(d, g)
  const bar = barOf(d)
  const point = (t: TraceryPlan, x: number, foils: number, on: Trace['set'] = 'panel') => {
    const all = (pts: P2[]) => lift([...pts, pts[0]], x), frameOf = all(opening(t.half, t.sill, t.spring, t.rise, HEAD))
    note(['windowWidth'], on, frameOf)
    note(['windowRise'], on, lift(archPoints(t.half, t.rise, t.spring, HEAD), x), ...t.lancets.map(l => lift(archPoints(l.half, l.rise, l.spring, 9, l.c), x)))
    note(['lights'], on, ...t.lancets.map(l => all(opening(l.half, t.sill + bar, l.spring, l.rise, 9, l.c))))
    note(['foils'], on, ...t.roses.map(r => all(foil(r.x, r.y, r.r * 0.93, r.r < 0.3 ? Math.min(foils, 4) : foils))))
    note(['tracery', 'barRoll'], on, ...t.rims.map(r => (r.closed ? all(r.path) : lift(r.path, x))))
    note(['glass'], on, frameOf, ...t.holes.map(all))
  }
  const win = planTracery(wh, sill, wspring, ratio, d.lights, d.foils, bar)
  const cw = poly(new THREE.Shape(), ccw([[-hb, g.triTop], [hb, g.triTop], [hb, g.wallTop], [-hb, g.wallTop]]))
  if (!variant.blind) cw.holes.push(poly(new THREE.Path(), opening(wh, sill, wspring, wh * ratio, HEAD)))
  wall.slab(cw, xi + 0.02, xo, 0, 1)
  // Against a tower the same tracery is carved on solid wall.
  if (variant.blind) blindTracery(panel, win, xi + 0.02, d.barRoll)
  else addWindow(panel, win, xi + g.tw * 0.5, xi + 0.02, { pane: variant.pane, bar: d.barRoll, coarse })
  point(win, xi + g.tw * 0.5, d.foils)
  // Parapet
  dressed.sweep([[xo, g.wallTop, hb], [xo, g.wallTop, -hb]], [0, 1, 0], [[-0.35, 0], [-0.2, 0.2], [0.05, 0.28], [0.25, 0.28], [0.25, 0]])
  // Where there are ways along the head of the walls, the parapet and the great roof are built with them.
  if (!high) wall.box([xo - 0.25, g.wallTop, -hb], [xo + 0.1, g.wallTop + 1, hb])

  // ---- High vault ----------------------------------------------------------------------------
  const rib = g.rib, web = centre.get('vault', 'web'), ribs = centre.get('vault', whole)
  const Y = (x: number, z: number) => g.spring + vaultY(g.va, g.vb, g.vaultRise, x, z), webs = d.masonry?.webs
  vaultCell(web, web, g.va, g.vb, 0, Y, g.web, coarse, undefined, 0, webs)
  const diag = Math.hypot(g.va, g.vb), seg = 26
  const arch = (hx: number, hz: number, half: number, cx = 0, cz = 0, rise = g.vaultRise, y0 = g.spring): Vec3[] => {
    const pts: Vec3[] = []
    for (let i = -seg; i <= seg; i++) { const t = Math.sin((i / seg) * (Math.PI / 2)); pts.push([cx + hx * t, y0 + archY(half, rise, t * half), cz + hz * t]) }
    return pts
  }
  const rw = rib * 0.42
  for (const s of [1, -1]) sweepRib(centre, 'vault', d, arch(g.va, s * g.vb, diag), [s * g.vb, 0, -g.va], rw, rib * 0.85)
  // Boss
  ribs.lathe([[0, g.H - rib * 1.25], [rib * 0.55, g.H - rib * 1.2], [rib * 0.95, g.H - rib], [rib * 1.05, g.H - rib * 0.7], [rib * 0.95, g.H - rib * 0.3], [rib * 0.9, g.H + 0.05]], 0, 0, 20)
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ribs.lathe([[0, g.H - rib * 1.32], [rib * 0.17, g.H - rib * 1.24], [rib * 0.2, g.H - rib * 1.1], [0, g.H - rib]], Math.cos(a) * rib * 0.62, Math.sin(a) * rib * 0.62, 8) }
  // Transverse and wall ribs belong to one side of the pier line, so half of each is built per side.
  const half = arch(g.va, 0, g.va).slice(seg)
  const arcs = [1, -1].map(s => arch(g.va, s * g.vb, diag)), lower = (p: Vec3[], by: number) => p.map(([x, y, z]) => [x, y - by, z] as Vec3)
  note(['vaultRise'], 'frame', half); note(['ribShape'], 'centre', ...arcs)
  note(['ribDepth'], 'centre', ...arcs, ...arcs.map(p => lower(p, rib * 0.85))); note(['ribDepth'], 'frame', half, lower(half, rib * 1.05))
  note(['webThickness'], 'frame', half, lower(half, -g.web))
  sweepRib(frame, 'vault', d, [...half].reverse(), [0, 0, 1], rw * 1.35, rib * 1.05)
  const wallRib: Vec3[] = []
  for (let i = -seg; i <= seg; i++) { const t = Math.sin((i / seg) * (Math.PI / 2)) * g.vb; wallRib.push([xi, Y(g.va, t), t]) }
  panel.get('vault', cut).sweep(wallRib, hanging(wallRib, [1, 0, 0]), ribProfile(rw * 0.7, rib * 0.45, 'chamfer'), false, voussoirs(d, wallRib, { tas: true }))

  // ---- Aisle ---------------------------------------------------------------------------------
  const ax = xo + g.aisleHalf + 0.05, aspr = g.arcadeTop - g.aisleRise - 0.25
  const AY = (x: number, z: number) => aspr + vaultY(g.aisleHalf, g.vb, g.aisleRise, x, z)
  const ad = Math.hypot(g.aisleHalf, g.vb), arb = Math.min(0.26, rib * 0.75)
  /** The web runs on into the outer wall. Its ribs come down on the face of it, over their capitals. */
  const landed = (path: Vec3[]) => path.map(([x, y, z]): Vec3 => [Math.min(x, g.outer - g.outerWall / 2), y, z])
  /** The vault over the aisle, which stands whether or not a chapel opens beside it. */
  const overAisle = (p: Pieces) => {
    const aw = p.get('aisle', 'web'), ar = p.get('aisle', whole)
    vaultCell(aw, aw, g.aisleHalf, g.vb, ax, AY, 0.2, coarse, undefined, 0, webs)
    for (const s of [1, -1]) sweepRib(p, 'aisle', d, landed(arch(g.aisleHalf, s * g.vb, ad, ax, 0, g.aisleRise, aspr)), [s * g.vb, 0, -g.aisleHalf], arb * 0.45, arb)
    ar.lathe([[0, aspr + g.aisleRise - arb * 1.3], [arb * 0.8, aspr + g.aisleRise - arb * 1.1], [arb, aspr + g.aisleRise - arb * 0.4], [arb * 0.9, aspr + g.aisleRise]], ax, 0, 14)
  }
  overAisle(aisle)
  const af = frame.get('aisle', 'dressed')
  sweepRib(frame, 'aisle', d, landed(arch(g.aisleHalf, 0, g.aisleHalf, ax, 0, g.aisleRise, aspr)), [0, 0, -1], arb * 0.62, arb * 1.2)
  const ox = g.outer - g.outerWall / 2
  const respond = new Pieces(), corbelled = new Pieces(), over = HEAD_ROOM + 0.95
  const shafts = (b: MeshBuilder, y: number, body?: MeshBuilder) => { for (const [z, q] of [[0, 0.17], [0.34, 0.12], [-0.34, 0.12]] as const) shaft(b, q, y, aspr, ox - 0.1, z, { cap: 0.45, base: 0.3, seg: 12, carving: d, body }) }
  if (!d.heights) shafts(frame.get('aisle', carvedOf(d, 'dressed')), 0.3, stemOf(frame, 'aisle', d))
  else {
    shafts(respond.get('aisle', carvedOf(d, 'dressed')), 0.3, stemOf(respond, 'aisle', d))
    const c = corbelled.get('aisle', carvedOf(d, 'dressed')); shafts(c, over, stemOf(corbelled, 'aisle', d))
    c.box([ox - 0.42, over - 0.14, -0.6], [ox + 0.05, over, 0.6]); c.frustum([ox - 0.02, 0], [0.06, 0.2], over - 0.62, [0.32, 0.52], over - 0.14, [ox - 0.06, 0])
  }
  if (g.capital < aspr) af.box([xo - 0.1, g.capital, -0.4], [xo + 0.25, aspr, 0.4])
  // Outer wall
  const aTop = g.arcadeTop + 0.6, awh = Math.max(0.35, Math.min(hb - 0.75, hb * d.windowWidth * 0.86)), aSill = Math.min(2.6, g.arcadeTop * 0.22)
  const aSpring = Math.max(aSill + 0.6, aspr + g.aisleRise - 0.7 - awh * ratio)
  const awin = planTracery(awh, aSill, aSpring, ratio, Math.min(4, d.lights), Math.min(6, d.foils), bar * 0.85)
  const os = poly(new THREE.Shape(), ccw([[-hb, 0], [hb, 0], [hb, aTop], [-hb, aTop]]))
  os.holes.push(poly(new THREE.Path(), opening(awh, aSill, aSpring, awh * ratio, HEAD)))
  aisle.get('aisle', 'wall').slab(os, ox, g.outer + g.outerWall / 2, 0, 1)
  addWindow(aisle, awin, g.outer, ox, { pane: 'aisle', bar: d.barRoll, coarse }); point(awin, g.outer, Math.min(6, d.foils), 'aisle')
  aisle.get('aisle', 'dressed').sweep([[ox, aSill - 0.35, -hb], [ox, aSill - 0.35, hb]], [0, 1, 0], [[-0.1, 0], [-0.04, 0.1], [0.05, 0.13], [0.1, 0]])

  // ---- Flying buttresses ---------------------------------------------------------------------
  const fl = flyers.get('flyer', 'wall'), fd = flyers.get('flyer', 'dressed')
  for (const t of g.tiers) {
    const soffit = flyerSoffit(g, t), span = g.flyX1 - g.flyX0, pts: P2[] = []
    for (let i = 0; i <= 22; i++) { const x = (span * i) / 22; pts.push([g.flyX0 + x, soffit(x)]) }
    const x0 = g.flyX0 - 0.12
    pts.push([g.flyX1, t.y + t.depth - g.slope * span], [x0, t.y + t.depth + g.slope * 0.12], [x0, soffit(0)])
    const face = (z: number) => loop(...pts.map(([x, y]) => [x, y, z] as Vec3)), z = g.fw / 2
    note(['flyerTiers', 'flyerDepth'], 'flyer', face(0))
    note(['flyerWidth'], 'flyer', face(z), face(-z))
    note(['flyerSlope'], 'flyer', [[g.flyX1, t.y + t.depth - g.slope * span, 0], [g.flyX0, t.y + t.depth, 0]])
    note(['flyerReach'], 'flyer', loop([g.flyX0, soffit(0), -z], [g.flyX0, t.y + t.depth, -z], [g.flyX0, t.y + t.depth, z], [g.flyX0, soffit(0), z]))
    if (laid && !coarse) {
      // A ring of voussoirs carries the flyer, and courses laid to its slope fill the wall above.
      const arc = pts.slice(0, 23), thick = Math.min(0.5, t.depth * 0.6), fall = Math.atan(g.slope), run = [0]; for (let i = 1; i < 23; i++) run.push(run[i - 1] + Math.hypot(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]))
      const top = (x: number) => t.y + t.depth - g.slope * (x - g.flyX0) - 0.02
      const back = arc.map(([x, y], i): P2 => { const a = arc[Math.max(0, i - 1)], b = arc[Math.min(22, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = Math.min(g.flyX1, Math.max(g.flyX0, x - ((b[1] - a[1]) / l) * thick)); return [nx, Math.min(top(nx), y + ((b[0] - a[0]) / l) * thick)] })
      const key = (x: number, y: number) => `${x.toFixed(4)},${y.toFixed(4)}`, n = Math.max(3, Math.round(run[22] / d.masonry!.voussoir)), place = new Map([...arc.map((q, i) => [key(...q), i] as const), ...back.map((q, i) => [key(...q), i] as const)]), on = new Set(arc.map(q => key(...q)))
      flyers.get('flyer', cut).slabZ(poly(new THREE.Shape(), ccw([...arc, ...[...back].reverse()])), -g.fw / 2, g.fw / 2, 1, (x, y, z, edge) => { const i = place.get(key(x, y)) ?? 0; return [edge ? z : on.has(key(x, y)) ? 0 : thick, (run[i] / run[22]) * n * 0.4] })
      fl.slabZ(poly(new THREE.Shape(), ccw([...back, ...pts.slice(23, 25), [x0, back[0][1]]])), -g.fw / 2, g.fw / 2, 1, (x, y, z, edge) => [(edge ? z : 0) + (edge && Math.abs(x - x0) > 0.01 ? 0 : x * Math.cos(fall) - y * Math.sin(fall)), (y - t.y) * Math.cos(fall) + x * Math.sin(fall)])
    } else fl.slabZ(poly(new THREE.Shape(), ccw(pts)), -g.fw / 2, g.fw / 2, 1)
    // Weathered coping
    const c: Vec3[] = [[g.flyX1 + 0.1, t.y + t.depth - g.slope * (span + 0.1), 0], [x0, t.y + t.depth + g.slope * 0.12, 0]]
    fd.sweep(c, [0, 0, 1], [[-g.fw / 2 - 0.12, -0.12], [-g.fw / 2 - 0.12, 0.06], [0, 0.34], [g.fw / 2 + 0.12, 0.06], [g.fw / 2 + 0.12, -0.12]])
  }

  // ---- Buttress ------------------------------------------------------------------------------
  const bu = mass.get('buttress', 'wall'), bd = mass.get('buttress', 'dressed'), stages = buttressStages(g), hw = g.bw / 2
  const profile: P2[] = [[stages[0].x0, 0], ...stages.flatMap(s => [[s.x1, s.y0], [s.x1, s.y1]] as P2[]), [stages[2].x0, stages[2].y1]]
  note(['buttressDepth'], 'buttress', loop(...profile.map(([x, y]) => [x, y, 0] as Vec3)))
  note(['buttressWidth'], 'buttress', ...[hw, -hw].map(z => profile.slice(1, -1).map(([x, y]) => [x, y, z] as Vec3)), loop([g.outer, 0, -hw], [g.outer + g.bd, 0, -hw], [g.outer + g.bd, 0, hw], [g.outer, 0, hw]))
  stages.forEach((s, i) => {
    bu.box([s.x0, i ? s.y0 : 1.1, -hw], [s.x1, s.y1, hw], i > 0)
    const next = stages[i + 1]
    if (next) bd.frustum([(s.x0 + s.x1) / 2, 0], [(s.x1 - s.x0) / 2 + 0.08, hw + 0.08], s.y1 - 0.12, [(next.x1 - next.x0) / 2, hw], s.y1 + (s.x1 - next.x1) * 1.3, [(next.x0 + next.x1) / 2, 0])
  })
  bd.frustum([(g.outer + g.outer + g.bd) / 2, 0], [g.bd / 2 + 0.16, hw + 0.16], 0, [g.bd / 2 + 0.16, hw + 0.16], 0.9)
  bd.frustum([(g.outer + g.outer + g.bd) / 2, 0], [g.bd / 2 + 0.16, hw + 0.16], 0.9, [g.bd / 2, hw], 1.1)
  const last = stages[2], pc = last.x1 - Math.min(0.95, (last.x1 - last.x0) / 2), topY = last.y1
  // Gabled cap with a pinnacle riding its outer end
  bd.frustum([(last.x0 + last.x1) / 2, 0], [(last.x1 - last.x0) / 2 + 0.12, hw + 0.12], topY - 0.1, [(last.x1 - last.x0) / 2 + 0.12, 0.05], topY + hw * 1.1)
  if (g.pinnacle > 0.4) {
    const q = Math.min(hw * 0.8, 0.85), body = g.pinnacle * 0.38, y0 = topY
    bd.box([pc - q, y0, -q], [pc + q, y0 + body, q])
    note(['pinnacleHeight'], 'buttress', ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [[pc + a * q, y0, b * q], [pc + a * q, y0 + body, b * q], [pc, y0 + g.pinnacle, 0]] as Vec3[]))
    bd.frustum([pc, 0], [q + 0.1, q + 0.1], y0 + body, [q * 0.86, q * 0.86], y0 + body + 0.25)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const gh = q * 1.9, base: P2 = [pc + dx * q * 0.98, dz * q * 0.98]
      bd.frustum(base, [dx ? 0.09 : q, dz ? 0.09 : q], y0 + body - 0.1, [dx ? 0.05 : 0.02, dz ? 0.05 : 0.02], y0 + body + gh)
    }
    const s0 = y0 + body + 0.25, s1 = y0 + g.pinnacle
    bd.lathe([[q * 0.98, s0], [0.07, s1 - 0.25], [0.2, s1 - 0.18], [0.22, s1 - 0.08], [0.05, s1], [0, s1 + 0.2]], pc, 0, 8)
    const crockets = Math.floor(((s1 - s0) / 0.6) * d.crockets)
    note(['crockets'], 'buttress', [[pc, s0, 0], [pc, s1, 0]])
    for (let i = 1; i < crockets; i++) for (let k = 0; k < 4; k++) {
      const t = i / crockets, a = (k / 4) * Math.PI * 2 + Math.PI / 4, rr = (q * 0.98 + (0.07 - q * 0.98) * t) + 0.05, y = s0 + (s1 - 0.25 - s0) * t
      bd.lathe([[0, y - 0.09], [0.09, y - 0.03], [0.11, y + 0.05], [0, y + 0.13]], pc + Math.cos(a) * rr, Math.sin(a) * rr, 6)
    }
  }

  // ---- Roofs ---------------------------------------------------------------------------------
  const lead = panel.get('roof', 'lead'), ex = xo + 0.05, ry = g.wallTop + 0.15
  const rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55), oy = g.outer + g.outerWall / 2 + 0.15
  /** A lead-covered slope with its boards, closed at the ends so that a section shows its thickness. */
  const slope = (lead: MeshBuilder, x0: number, y0: number, x1: number, y1: number, t: number) => {
    lead.quad([x0, y0, hb], [x0, y0, -hb], [x1, y1, -hb], [x1, y1, hb])
    lead.quad([x1, y1 - t, hb], [x1, y1 - t, -hb], [x0, y0 - t, -hb], [x0, y0 - t, hb])
    lead.quad([x0, y0 - t, hb], [x0, y0, hb], [x1, y1, hb], [x1, y1 - t, hb]); lead.quad([x1, y1 - t, -hb], [x1, y1, -hb], [x0, y0, -hb], [x0, y0 - t, -hb])
    lead.quad([x0, y0 - t, -hb], [x0, y0, -hb], [x0, y0, hb], [x0, y0 - t, hb])
  }
  if (!variant.roofless && !high) slope(lead, ex, ry, 0, ry + g.roofRise, 0.35)
  const aisleRoof = (p: Pieces) => slope(p.get('roof', 'lead'), oy, aTop, xo, rl, 0.25)
  aisleRoof(aisle)

  // ---- Waves. The aisle is built straight and then bent, so that windows, courses and the vault all follow the wall.
  const plain = variant.straight || variant.blind ? null : waveOf(d, g), wave = plain && { ...plain, flip: variant.flip }, line = (y: number): Vec3[] => Array.from({ length: 49 }, (_, i) => { const z = (i / 24 - 1) * hb; return [ox + (wave ? swell(wave, y, z) : 0), y, z] })
  if (wave) {
    // Fine enough that no flat facet strays more than a centimetre from the curve, along the wall or, where it twists, up it.
    const { turn, twist } = strain(wave), stray = coarse ? 0.04 : 0.01, many = Math.max(wave.foot.count, wave.top.count), dz = Math.max(0.09, Math.min(g.L / many / (coarse ? 8 : 12), Math.sqrt((8 * stray) / Math.max(turn, 1e-6)))), dy = Math.max(1, Math.min((4 * stray) / Math.max(twist * dz, 1e-9), wave.bow ? wave.high * Math.sqrt(stray / Math.abs(wave.bow)) : Infinity)), dx = (wave.x1 - wave.x0) / (coarse ? 3 : 8), long = (a: Vec3, b: Vec3) => Math.abs(a[2] - b[2]) > dz || Math.abs(a[1] - b[1]) > dy || Math.abs(Math.min(wave.x1, Math.max(wave.x0, a[0])) - Math.min(wave.x1, Math.max(wave.x0, b[0]))) > dx
    for (const { b } of aisle.map.values()) { b.refine(long); b.shift((x, y, z, n) => bend(wave, x, y, z, n)) }
    for (const list of Object.values(traces)) for (const t of list) if (t.set === 'aisle') t.path = t.path.flatMap((p, i, all) => { const q = all[i - 1], n = q ? Math.max(1, Math.ceil(Math.abs(p[2] - q[2]) / (dz * 2))) : 1; return Array.from({ length: n }, (_, k): Vec3 => { const f = (k + 1) / n, at = (j: 0 | 1 | 2) => (q ? q[j] + (p[j] - q[j]) * f : p[j]); return [bentX(wave, at(0), at(1), at(2)), at(1), at(2)] }) })
    // Where the foot swells outwards the paving goes with it.
    if (wave.foot.size) { const pave = aisle.get('floor', 'paving'), n = (coarse ? 8 : 24) * wave.foot.count, at = (i: number) => (i / n - 0.5) * g.L; for (let i = 0; i < n; i++) { const a = Math.max(0, swell(wave, 0, at(i))), b = Math.max(0, swell(wave, 0, at(i + 1))); if (a + b > 0) pave.quad([g.outer, 0.002, at(i + 1)], [g.outer + b, 0.002, at(i + 1)], [g.outer + a, 0.002, at(i)], [g.outer, 0.002, at(i)]) } }
  }
  const edges: [(keyof BayDesign)[], Vec3[][]][] = [[['waveFoot', 'waveCount', 'waveSlideFoot'], [line(0.05)]], [['waveTop', 'waveCountTop', 'waveSlideTop'], [line(aTop)]], [['waveBreadth', 'waveBoth', 'waveRest'], [line(0.05), line(aTop)]], [['waveBow'], [0, -hb / 2, hb / 2].map(z => Array.from({ length: 13 }, (_, i): Vec3 => [ox + (wave ? swell(wave, (i / 12) * aTop, z) : 0), (i / 12) * aTop, z]))]]
  for (const [keys, paths] of edges) note(keys, 'aisle', ...paths)

  // ---- Floor ---------------------------------------------------------------------------------
  const fx = g.outer + g.outerWall / 2
  floor.get('floor', 'paving').quad([0, 0, hb], [fx, 0, hb], [fx, 0, -hb], [0, 0, -hb])

  // ---- End wall --------------------------------------------------------------------------------
  const end = new Pieces(), eh = Math.min(g.va * 0.62, (g.H - g.arcadeTop * 0.5) * 0.4), eSill = g.arcadeTop * 0.5
  const eSpring = Math.max(eSill + 1, g.H - 1.6 - eh * 1.5)
  const eWin = planTracery(eh, eSill, eSpring, 1.5, 4, 8, bar * 1.3)
  const gable: P2[] = [[-fx, 0], [fx, 0], [fx, aTop], [xo, rl], [xo, g.wallTop], [0, g.wallTop + g.roofRise], [-xo, g.wallTop], [-xo, rl], [-fx, aTop]]
  const es = poly(new THREE.Shape(), ccw(gable))
  es.holes.push(poly(new THREE.Path(), opening(eh, eSill, eSpring, eWin.rise, HEAD)))
  end.get('wall', 'wall').slab(es, 0, 1.4, 0, 1)
  addWindow(end, eWin, 0.7, 0, { pane: 'wall', part: 'wall', bar: d.barRoll, coarse })

  return { dims: g, frame: frame.build(), respond: respond.build(), corbelled: corbelled.build(), flyer: flyers.build(), buttress: mass.build(), aisle: aisle.build(), floor: floor.build(), panel: panel.build(), centre: centre.build(), end: end.build(), window: win, aisleWindow: awin, endWindow: eWin, traces, cover: p => { overAisle(p); aisleRoof(p) } }
}

