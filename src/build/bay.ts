import * as THREE from 'three'
import { archY, derive, m, vaultY, type BayDesign, type Dims } from '../model/params'
import { buttressStages, flyerSoffit } from '../structure/analyse'
import { MeshBuilder, type P2, type Vec3 } from './mesh'
import { archPoints, ccw, foil, opening, planTracery, poly, ribProfile, rollProfile, type TraceryPlan } from './shapes'

export type Part = 'pier' | 'arcade' | 'triforium' | 'window' | 'wall' | 'vault' | 'flyer' | 'buttress' | 'roof' | 'floor' | 'aisle'
export type Finish = 'wall' | 'dressed' | 'web' | 'lead' | 'paving' | 'glass' | 'timber'
export interface Piece { part: Part; finish: Finish; geometry: THREE.BufferGeometry }
export interface Bay {
  dims: Dims
  /** Repeats at every pier line, on one side. */
  frame: Piece[]
  /** Repeats in every bay, on one side. */
  panel: Piece[]
  /** Repeats in every bay, across the nave. */
  centre: Piece[]
  /** Closes the nave at either end, so that all light comes through glass. Built facing -x, spanning z. */
  end: Piece[]
  window: TraceryPlan
  aisleWindow: TraceryPlan
  endWindow: TraceryPlan
  /** For each choice, the outline of what it shapes, so that it can be pointed out. */
  traces: Traces
}
/** Paths in the space of one set of pieces. */
export interface Trace { set: 'frame' | 'panel' | 'centre'; path: Vec3[] }
export type Traces = Partial<Record<keyof BayDesign, Trace[]>>

class Pieces {
  map = new Map<string, { part: Part; finish: Finish; b: MeshBuilder }>()
  get(part: Part, finish: Finish) {
    const k = part + finish
    let v = this.map.get(k)
    if (!v) this.map.set(k, (v = { part, finish, b: new MeshBuilder() }))
    return v.b
  }
  build(): Piece[] { return [...this.map.values()].filter(v => v.b.idx.length).map(v => ({ part: v.part, finish: v.finish, geometry: v.b.build() })) }
}

const atticBase = (r: number, y: number, h: number): P2[] => {
  const p: P2[] = [[r * 1.42, y], [r * 1.42, y + h * 0.18]]
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI; p.push([r * (1.26 + 0.15 * Math.cos(a)), y + h * (0.32 + 0.14 * Math.sin(a))]) }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI; p.push([r * (1.2 - 0.1 * Math.sin(a)), y + h * (0.48 + 0.24 * (i / 4))]) }
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * Math.PI; p.push([r * (1.08 + 0.08 * Math.cos(a)), y + h * (0.82 + 0.1 * Math.sin(a))]) }
  p.push([r, y + h])
  return p
}

/** A bell capital with two rings of curled leaves under a moulded abacus. */
function capital(b: MeshBuilder, r: number, y: number, h: number, cx: number, cz: number, seg = 24, leaves = 8) {
  // A leaf a hand high needs fewer facets than one a man could stand on.
  const small = r < 0.3, steps = small ? 5 : 7
  const bell: P2[] = [[r * 1.12, y - h * 0.08], [r * 1.12, y], [r, y + 0.01]]
  for (let i = 1; i <= 6; i++) { const t = i / 6; bell.push([r * (1 + 0.42 * t * t * t), y + h * 0.78 * t]) }
  bell.push([r * 1.55, y + h * 0.8], [r * 1.62, y + h * 0.88], [r * 1.62, y + h], [r * 0.6, y + h])
  b.lathe(bell, cx, cz, seg)
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < leaves; k++) {
    const a = ((k + ring * 0.5) / leaves) * Math.PI * 2, y0 = y + h * (0.05 + ring * 0.3), top = y + h * (0.46 + ring * 0.33)
    const dir = [Math.cos(a), Math.sin(a)], perp: Vec3 = [-dir[1], 0, dir[0]]
    const path: Vec3[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, curl = Math.max(0, t - 0.7) / 0.3
      const R = r * (1.04 + 0.42 * (ring * 0.35 + t * 0.75) ** 2.4) + r * 0.17 * Math.sin(curl * Math.PI * 0.8)
      path.push([cx + dir[0] * R, y0 + (top - y0) * (t - curl * 0.13), cz + dir[1] * R])
    }
    const w = ((r * Math.PI) / leaves) * 0.72
    b.sweep(path, perp, small ? [[-w, 0], [0, r * 0.11], [w, 0]] : [[-w, 0], [-w * 0.4, r * 0.07], [0, r * 0.11], [w * 0.4, r * 0.07], [w, 0]])
    b.lathe([[0, top - r * 0.13], [r * 0.1, top - r * 0.07], [r * 0.12, top], [r * 0.07, top + r * 0.08], [0, top + r * 0.1]], path[steps][0] + dir[0] * r * 0.03, path[steps][2] + dir[1] * r * 0.03, small ? 5 : 7)
  }
}

function shaft(b: MeshBuilder, r: number, y0: number, y1: number, x: number, z: number, o: { base?: number; cap?: number; seg?: number; rings?: number[]; leaves?: number } = {}) {
  const base = o.base ?? r * 1.5, cap = o.cap ?? r * 2.6, seg = o.seg ?? 14
  if (base) b.lathe(atticBase(r, y0, base), x, z, seg)
  b.lathe([[r, y0 + base], [r, y1 - cap]], x, z, seg)
  b.bed(r, y0 + base, x, z, seg)
  for (const y of o.rings ?? []) if (y > y0 + 0.5 && y < y1 - cap - 0.3) b.lathe([[r, y - 0.12], [r * 1.35, y - 0.06], [r * 1.35, y + 0.06], [r, y + 0.12]], x, z, seg)
  if (cap) capital(b, r, y1 - cap, cap, x, z, seg, o.leaves ?? 6)
}

const lift = (pts: P2[], x: number): Vec3[] => pts.map(([s, y]) => [x, y, s])

/** `coarse` gives the same masses in few triangles, for the double that gathers bounced light. */
export function buildBay(d: BayDesign, coarse = false): Bay {
  const ARC = coarse ? 4 : 18, HEAD = coarse ? 3 : 16
  const g = derive(d)
  const frame = new Pieces(), panel = new Pieces(), centre = new Pieces()
  const xi = g.a - g.tw / 2, xo = g.a + g.tw / 2, hb = g.L / 2
  const traces: Traces = {}
  const note = (keys: (keyof BayDesign)[], set: Trace['set'], ...paths: Vec3[][]) => { if (!coarse) for (const k of keys) (traces[k] ??= []).push(...paths.map(path => ({ set, path }))) }
  const ring = (R: number, y: number, x = 0, z = 0): Vec3[] => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * R, y, z + Math.sin((i / 24) * Math.PI * 2) * R])
  const sides = (R: number, y0: number, y1: number, x: number, z: number): Vec3[][] => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [[x + a * R, y0, z + b * R], [x + a * R, y1, z + b * R]])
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
  const pier = frame.get('pier', 'dressed')
  const R = g.D / 2, r = Math.min(m(d.shaftDiameter) / 2, R * 0.45)
  const plinth = 0.45, capH = Math.min(1.25, R * 0.95)
  pier.frustum([g.a, 0], [R * 1.5, R * 1.5], 0, [R * 1.5, R * 1.5], plinth * 0.7)
  pier.frustum([g.a, 0], [R * 1.5, R * 1.5], plinth * 0.7, [R * 1.4, R * 1.4], plinth)
  pier.lathe(atticBase(R, plinth, 0.5), g.a, 0, 40)
  pier.lathe([[R, plinth + 0.5], [R, g.capital - capH]], g.a, 0, 40)
  pier.bed(R, plinth + 0.5, g.a, 0, 40)
  capital(pier, R, g.capital - capH, capH, g.a, 0, 40, 16)
  note(['pierDiameter'], 'frame', ring(R, plinth + 0.5, g.a), ring(R, g.capital - capH, g.a), ...sides(R, plinth + 0.5, g.capital - capH, g.a, 0))
  const ns = Math.max(0, Math.round(d.pierShafts))
  for (let i = 0; i < ns; i++) {
    const a = (i / ns) * Math.PI * 2, q = R + r * 0.35
    shaft(pier, r, plinth, g.capital, g.a + Math.cos(a) * q, Math.sin(a) * q, { cap: capH * 0.8, seg: 16 })
    note(['pierShafts', 'shaftDiameter'], 'frame', ring(r, plinth + 0.3, g.a + Math.cos(a) * q, Math.sin(a) * q), ring(r, g.capital - capH * 0.8, g.a + Math.cos(a) * q, Math.sin(a) * q), ...sides(r, plinth + 0.3, g.capital - capH * 0.8, g.a + Math.cos(a) * q, Math.sin(a) * q))
  }
  // Square block that gathers arches, wall and vault shafts above the capital.
  pier.box([g.a - R * 1.35, g.capital, -R * 1.35], [g.a + R * 1.35, g.capital + 0.28, R * 1.35])

  // Wall shafts that carry the high vault: one for each rib, falling to the pier capital.
  const wr = Math.min(0.2, r * 0.75), cap = 0.62
  const cluster: [number, number, number][] = [[xi - wr * 1.6, 0, wr * 1.45], [xi - wr * 0.8, wr * 2.3, wr], [xi - wr * 0.8, -wr * 2.3, wr], [xi - wr * 0.1, wr * 4.1, wr * 0.8], [xi - wr * 0.1, -wr * 4.1, wr * 0.8]]
  frame.get('wall', 'dressed').box([xi - 0.06, g.capital + 0.28, -wr * 5], [xi + 0.3, g.spring - 0.1, wr * 5])
  for (const [x, z, q] of cluster) shaft(pier, q, g.capital + 0.28, g.spring, x, z, { base: 0.3, cap, seg: 12, rings: [g.arcadeTop, g.triTop], leaves: 6 })
  pier.box([xi - wr * 4, g.spring, -wr * 6], [xi + 0.3, g.spring + 0.16, wr * 6])

  // Solid wall between the openings, at the pier line.
  // ---- Bay wall ------------------------------------------------------------------------------
  const wall = panel.get('wall', 'wall'), dressed = panel.get('wall', 'dressed'), arc = panel.get('arcade', 'dressed')
  const arcSpring = g.capital + 0.28
  const orders = Math.max(1, Math.round(d.mouldings))
  note(['arcadeRise', 'mouldings'], 'panel', lift(archPoints(g.arcHalf, g.arcadeRise, arcSpring, ARC), xi))
  const step = Math.min(0.22, g.arcHalf * 0.09)
  const outerHalf = g.arcHalf, outerRise = g.arcadeRise
  const spandrel = (half: number, rise: number, top: number): THREE.Shape =>
    poly(new THREE.Shape(), ccw([[-hb, arcSpring], ...archPoints(half, rise, arcSpring, ARC), [hb, arcSpring], [hb, top], [-hb, top]]))
  // Recessed orders: the innermost is the narrowest.
  wall.slab(spandrel(outerHalf, outerRise, g.arcadeTop), xi, xo, 0, 1)
  for (let o = 1; o <= orders; o++) {
    const h = outerHalf - step * o, t = (g.tw / 2) * (1 - o / (orders + 1.2))
    if (h < 0.3) break
    note(['mouldings'], 'panel', lift(archPoints(h, outerRise - step * o, arcSpring, ARC), g.a - t))
    const ring = ccw([...archPoints(h, outerRise - step * o, arcSpring, ARC), ...archPoints(outerHalf + 0.02, outerRise + 0.02, arcSpring, ARC).reverse()])
    arc.slab(poly(new THREE.Shape(), ring), g.a - t, g.a + t, 0, 1)
    for (const s of [-1, 1]) arc.sweep(lift(archPoints(h + step * 0.55, outerRise - step * (o - 0.55), arcSpring, ARC), g.a + s * t), [1, 0, 0], rollProfile(step * 0.4), false)
  }
  for (const x of [xi, xo]) arc.sweep(lift(archPoints(outerHalf + 0.16, outerRise + 0.16, arcSpring, ARC), x), [1, 0, 0], rollProfile(0.09), false)

  // String courses mark the storeys.
  for (const y of [g.arcadeTop, g.triTop]) dressed.sweep([[xi, y, -hb], [xi, y, hb]], [0, 1, 0], [[-0.13, 0], [-0.05, -0.12], [0.05, -0.16], [0.12, -0.16], [0.14, 0]].map(([a, b]) => [a, -b] as P2))

  // ---- Triforium -----------------------------------------------------------------------------
  const tri = panel.get('triforium', 'dressed'), triH = g.triTop - g.arcadeTop
  const gal = Math.max(0.5, hb - Math.max(R * 0.7, wr * 5.4)), n = Math.max(1, Math.round(d.triforiumArches))
  const ty0 = g.arcadeTop + 0.16, ty1 = g.triTop - 0.35
  const hole = ccw([[-gal, ty0], [gal, ty0], [gal, ty1], [-gal, ty1]])
  const backDepth = Math.min(g.tw * 0.62, 1)
  const tw = poly(new THREE.Shape(), ccw([[-hb, g.arcadeTop], [hb, g.arcadeTop], [hb, g.triTop], [-hb, g.triTop]]))
  tw.holes.push(poly(new THREE.Path(), hole))
  wall.slab(tw, xi, xi + backDepth, 0, 1)
  panel.get('triforium', 'wall').box([xi + backDepth, g.arcadeTop, -hb], [xo, g.triTop, hb])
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
    shaft(tri, q, ty0, aspring, xi + 0.1 + plate / 2, Math.max(-gal + q, Math.min(gal - q, z)), { base: 0.16, cap: Math.min(0.34, triH * 0.1), seg: 10, leaves: 5 })
  }

  // ---- Clerestory window ---------------------------------------------------------------------
  const wh = Math.max(0.4, Math.min(hb - wr * 5.2, hb * d.windowWidth))
  const sill = g.triTop + 0.7
  const ratio = Math.max(1, d.windowRise)
  // Its head must stay under the wall rib.
  let wspring = g.H - 0.75 - wh * ratio
  for (let k = 0; k < 40 && archPoints(wh, wh * ratio, wspring, 12).some(([s, y]) => y > g.spring + vaultY(g.va, g.vb, g.vaultRise, g.va, s) - 0.35 && y > g.spring); k++) wspring -= 0.2
  wspring = Math.max(sill + 0.8, wspring)
  const bar = 0.11 + 0.17 * d.tracery
  const point = (t: TraceryPlan, x: number, foils: number) => {
    const all = (pts: P2[]) => lift([...pts, pts[0]], x), frameOf = all(opening(t.half, t.sill, t.spring, t.rise, HEAD))
    note(['windowWidth'], 'panel', frameOf)
    note(['windowRise'], 'panel', lift(archPoints(t.half, t.rise, t.spring, HEAD), x), ...t.lancets.map(l => lift(archPoints(l.half, l.rise, l.spring, 9, l.c), x)))
    note(['lights'], 'panel', ...t.lancets.map(l => all(opening(l.half, t.sill + bar, l.spring, l.rise, 9, l.c))))
    note(['foils'], 'panel', ...t.roses.map(r => all(foil(r.x, r.y, r.r * 0.93, r.r < 0.3 ? Math.min(foils, 4) : foils))))
    note(['tracery'], 'panel', ...t.rims.map(r => (r.closed ? all(r.path) : lift(r.path, x))))
    note(['glass'], 'panel', frameOf, ...t.holes.map(all))
  }
  const win = planTracery(wh, sill, wspring, ratio, d.lights, d.foils, bar)
  const cw = poly(new THREE.Shape(), ccw([[-hb, g.triTop], [hb, g.triTop], [hb, g.wallTop], [-hb, g.wallTop]]))
  cw.holes.push(poly(new THREE.Path(), opening(wh, sill, wspring, wh * ratio, HEAD)))
  wall.slab(cw, xi + 0.02, xo, 0, 1)
  addWindow(panel, win, xi + g.tw * 0.5, xi + 0.02); point(win, xi + g.tw * 0.5, d.foils)
  // Parapet
  dressed.sweep([[xo, g.wallTop, hb], [xo, g.wallTop, -hb]], [0, 1, 0], [[-0.35, 0], [-0.2, 0.2], [0.05, 0.28], [0.25, 0.28], [0.25, 0]])
  wall.box([xo - 0.25, g.wallTop, -hb], [xo + 0.1, g.wallTop + 1, hb])

  // ---- High vault ----------------------------------------------------------------------------
  const rib = g.rib, web = centre.get('vault', 'web'), ribs = centre.get('vault', 'dressed')
  const Y = (x: number, z: number) => g.spring + vaultY(g.va, g.vb, g.vaultRise, x, z)
  vaultCell(web, web, g.va, g.vb, 0, Y, g.web, coarse)
  const diag = Math.hypot(g.va, g.vb), seg = 26
  const arch = (hx: number, hz: number, half: number, cx = 0, cz = 0, rise = g.vaultRise, y0 = g.spring): Vec3[] => {
    const pts: Vec3[] = []
    for (let i = -seg; i <= seg; i++) { const t = Math.sin((i / seg) * (Math.PI / 2)); pts.push([cx + hx * t, y0 + archY(half, rise, t * half), cz + hz * t]) }
    return pts
  }
  const rw = rib * 0.42
  for (const s of [1, -1]) ribs.sweep(arch(g.va, s * g.vb, diag), [s * g.vb, 0, -g.va], ribProfile(rw, rib * 0.85))
  // Boss
  ribs.lathe([[0, g.H - rib * 1.25], [rib * 0.55, g.H - rib * 1.2], [rib * 0.95, g.H - rib], [rib * 1.05, g.H - rib * 0.7], [rib * 0.95, g.H - rib * 0.3], [rib * 0.9, g.H + 0.05]], 0, 0, 20)
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ribs.lathe([[0, g.H - rib * 1.32], [rib * 0.17, g.H - rib * 1.24], [rib * 0.2, g.H - rib * 1.1], [0, g.H - rib]], Math.cos(a) * rib * 0.62, Math.sin(a) * rib * 0.62, 8) }
  // Transverse and wall ribs belong to one side of the pier line, so half of each is built per side.
  const tr = frame.get('vault', 'dressed')
  const half = arch(g.va, 0, g.va).slice(seg)
  const arcs = [1, -1].map(s => arch(g.va, s * g.vb, diag)), lower = (p: Vec3[], by: number) => p.map(([x, y, z]) => [x, y - by, z] as Vec3)
  note(['vaultRise'], 'frame', half)
  note(['ribDepth'], 'centre', ...arcs, ...arcs.map(p => lower(p, rib * 0.85))); note(['ribDepth'], 'frame', half, lower(half, rib * 1.05))
  note(['webThickness'], 'frame', half, lower(half, -g.web))
  tr.sweep([...half].reverse(), [0, 0, 1], ribProfile(rw * 1.35, rib * 1.05))
  const wallRib: Vec3[] = []
  for (let i = -seg; i <= seg; i++) { const t = Math.sin((i / seg) * (Math.PI / 2)) * g.vb; wallRib.push([xi, Y(g.va, t), t]) }
  panel.get('vault', 'dressed').sweep(wallRib, [1, 0, 0], ribProfile(rw * 0.7, rib * 0.45, true))

  // ---- Aisle ---------------------------------------------------------------------------------
  const ax = xo + g.aisleHalf + 0.05, aspr = g.arcadeTop - g.aisleRise - 0.25
  const aw = panel.get('aisle', 'web'), ar = panel.get('aisle', 'dressed')
  const AY = (x: number, z: number) => aspr + vaultY(g.aisleHalf, g.vb, g.aisleRise, x, z)
  vaultCell(aw, aw, g.aisleHalf, g.vb, ax, AY, 0.2, coarse)
  const ad = Math.hypot(g.aisleHalf, g.vb), arb = Math.min(0.26, rib * 0.75)
  for (const s of [1, -1]) ar.sweep(arch(g.aisleHalf, s * g.vb, ad, ax, 0, g.aisleRise, aspr), [s * g.vb, 0, -g.aisleHalf], ribProfile(arb * 0.45, arb))
  ar.lathe([[0, aspr + g.aisleRise - arb * 1.3], [arb * 0.8, aspr + g.aisleRise - arb * 1.1], [arb, aspr + g.aisleRise - arb * 0.4], [arb * 0.9, aspr + g.aisleRise]], ax, 0, 14)
  const af = frame.get('aisle', 'dressed')
  af.sweep(arch(g.aisleHalf, 0, g.aisleHalf, ax, 0, g.aisleRise, aspr), [0, 0, -1], ribProfile(arb * 0.62, arb * 1.2))
  const ox = g.outer - g.outerWall / 2
  for (const [z, q] of [[0, 0.17], [0.34, 0.12], [-0.34, 0.12]] as const) shaft(af, q, 0.3, aspr, ox - 0.1, z, { cap: 0.45, base: 0.3, seg: 12 })
  if (g.capital < aspr) af.box([xo - 0.1, g.capital, -0.4], [xo + 0.25, aspr, 0.4])
  // Outer wall
  const aTop = g.arcadeTop + 0.6, awh = Math.max(0.35, Math.min(hb - 0.75, hb * d.windowWidth * 0.86)), aSill = Math.min(2.6, g.arcadeTop * 0.22)
  const aSpring = Math.max(aSill + 0.6, aspr + g.aisleRise - 0.7 - awh * ratio)
  const awin = planTracery(awh, aSill, aSpring, ratio, Math.min(4, d.lights), Math.min(6, d.foils), bar * 0.85)
  const os = poly(new THREE.Shape(), ccw([[-hb, 0], [hb, 0], [hb, aTop], [-hb, aTop]]))
  os.holes.push(poly(new THREE.Path(), opening(awh, aSill, aSpring, awh * ratio, HEAD)))
  panel.get('aisle', 'wall').slab(os, ox, g.outer + g.outerWall / 2, 0, 1)
  addWindow(panel, awin, g.outer, ox, 'aisle'); point(awin, g.outer, Math.min(6, d.foils))
  panel.get('aisle', 'dressed').sweep([[ox, aSill - 0.35, -hb], [ox, aSill - 0.35, hb]], [0, 1, 0], [[-0.1, 0], [-0.04, 0.1], [0.05, 0.13], [0.1, 0]])

  // ---- Flying buttresses ---------------------------------------------------------------------
  const fl = frame.get('flyer', 'wall'), fd = frame.get('flyer', 'dressed')
  for (const t of g.tiers) {
    const soffit = flyerSoffit(g, t), span = g.flyX1 - g.flyX0, pts: P2[] = []
    for (let i = 0; i <= 22; i++) { const x = (span * i) / 22; pts.push([g.flyX0 + x, soffit(x)]) }
    const x0 = g.flyX0 - 0.12
    pts.push([g.flyX1, t.y + t.depth - g.slope * span], [x0, t.y + t.depth + g.slope * 0.12], [x0, soffit(0)])
    const face = (z: number) => loop(...pts.map(([x, y]) => [x, y, z] as Vec3)), z = g.fw / 2
    note(['flyerTiers', 'flyerDepth'], 'frame', face(0))
    note(['flyerWidth'], 'frame', face(z), face(-z))
    note(['flyerSlope'], 'frame', [[g.flyX1, t.y + t.depth - g.slope * span, 0], [g.flyX0, t.y + t.depth, 0]])
    note(['flyerReach'], 'frame', loop([g.flyX0, soffit(0), -z], [g.flyX0, t.y + t.depth, -z], [g.flyX0, t.y + t.depth, z], [g.flyX0, soffit(0), z]))
    fl.slabZ(poly(new THREE.Shape(), ccw(pts)), -g.fw / 2, g.fw / 2, 1)
    // Weathered coping
    const c: Vec3[] = [[g.flyX1 + 0.1, t.y + t.depth - g.slope * (span + 0.1), 0], [x0, t.y + t.depth + g.slope * 0.12, 0]]
    fd.sweep(c, [0, 0, 1], [[-g.fw / 2 - 0.12, -0.12], [-g.fw / 2 - 0.12, 0.06], [0, 0.34], [g.fw / 2 + 0.12, 0.06], [g.fw / 2 + 0.12, -0.12]])
  }

  // ---- Buttress ------------------------------------------------------------------------------
  const bu = frame.get('buttress', 'wall'), bd = frame.get('buttress', 'dressed'), stages = buttressStages(g), hw = g.bw / 2
  const profile: P2[] = [[stages[0].x0, 0], ...stages.flatMap(s => [[s.x1, s.y0], [s.x1, s.y1]] as P2[]), [stages[2].x0, stages[2].y1]]
  note(['buttressDepth'], 'frame', loop(...profile.map(([x, y]) => [x, y, 0] as Vec3)))
  note(['buttressWidth'], 'frame', ...[hw, -hw].map(z => profile.slice(1, -1).map(([x, y]) => [x, y, z] as Vec3)), loop([g.outer, 0, -hw], [g.outer + g.bd, 0, -hw], [g.outer + g.bd, 0, hw], [g.outer, 0, hw]))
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
    note(['pinnacleHeight'], 'frame', ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [[pc + a * q, y0, b * q], [pc + a * q, y0 + body, b * q], [pc, y0 + g.pinnacle, 0]] as Vec3[]))
    bd.frustum([pc, 0], [q + 0.1, q + 0.1], y0 + body, [q * 0.86, q * 0.86], y0 + body + 0.25)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const gh = q * 1.9, base: P2 = [pc + dx * q * 0.98, dz * q * 0.98]
      bd.frustum(base, [dx ? 0.09 : q, dz ? 0.09 : q], y0 + body - 0.1, [dx ? 0.05 : 0.02, dz ? 0.05 : 0.02], y0 + body + gh)
    }
    const s0 = y0 + body + 0.25, s1 = y0 + g.pinnacle
    bd.lathe([[q * 0.98, s0], [0.07, s1 - 0.25], [0.2, s1 - 0.18], [0.22, s1 - 0.08], [0.05, s1], [0, s1 + 0.2]], pc, 0, 8)
    const crockets = Math.max(2, Math.floor((s1 - s0) / 0.6))
    for (let i = 1; i < crockets; i++) for (let k = 0; k < 4; k++) {
      const t = i / crockets, a = (k / 4) * Math.PI * 2 + Math.PI / 4, rr = (q * 0.98 + (0.07 - q * 0.98) * t) + 0.05, y = s0 + (s1 - 0.25 - s0) * t
      bd.lathe([[0, y - 0.09], [0.09, y - 0.03], [0.11, y + 0.05], [0, y + 0.13]], pc + Math.cos(a) * rr, Math.sin(a) * rr, 6)
    }
  }

  // ---- Roofs ---------------------------------------------------------------------------------
  const lead = panel.get('roof', 'lead'), ex = xo + 0.05, ry = g.wallTop + 0.15
  const rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55), oy = g.outer + g.outerWall / 2 + 0.15
  /** A lead-covered slope with its boards, closed at the ends so that a section shows its thickness. */
  const slope = (x0: number, y0: number, x1: number, y1: number, t: number) => {
    lead.quad([x0, y0, hb], [x0, y0, -hb], [x1, y1, -hb], [x1, y1, hb])
    lead.quad([x1, y1 - t, hb], [x1, y1 - t, -hb], [x0, y0 - t, -hb], [x0, y0 - t, hb])
    lead.quad([x0, y0 - t, hb], [x0, y0, hb], [x1, y1, hb], [x1, y1 - t, hb]); lead.quad([x1, y1 - t, -hb], [x1, y1, -hb], [x0, y0, -hb], [x0, y0 - t, -hb])
    lead.quad([x0, y0 - t, -hb], [x0, y0, -hb], [x0, y0, hb], [x0, y0 - t, hb])
  }
  slope(ex, ry, 0, ry + g.roofRise, 0.35)
  slope(oy, aTop, xo, rl, 0.25)

  // ---- Floor ---------------------------------------------------------------------------------
  const fx = g.outer + g.outerWall / 2
  panel.get('floor', 'paving').quad([0, 0, hb], [fx, 0, hb], [fx, 0, -hb], [0, 0, -hb])

  // ---- End wall --------------------------------------------------------------------------------
  const end = new Pieces(), eh = Math.min(g.va * 0.62, (g.H - g.arcadeTop * 0.5) * 0.4), eSill = g.arcadeTop * 0.5
  const eSpring = Math.max(eSill + 1, g.H - 1.6 - eh * 1.5)
  const eWin = planTracery(eh, eSill, eSpring, 1.5, 4, 8, bar * 1.3)
  const gable: P2[] = [[-fx, 0], [fx, 0], [fx, aTop], [xo, rl], [xo, g.wallTop], [0, g.wallTop + g.roofRise], [-xo, g.wallTop], [-xo, rl], [-fx, aTop]]
  const es = poly(new THREE.Shape(), ccw(gable))
  es.holes.push(poly(new THREE.Path(), opening(eh, eSill, eSpring, eWin.rise, HEAD)))
  end.get('wall', 'wall').slab(es, 0, 1.4, 0, 1)
  addWindow(end, eWin, 0.7, 0, 'wall')

  return { dims: g, frame: frame.build(), panel: panel.build(), centre: centre.build(), end: end.build(), window: win, aisleWindow: awin, endWindow: eWin, traces }
}

function addWindow(p: Pieces, t: TraceryPlan, x: number, face: number, pane: Part = 'window') {
  const stone = p.get('window', 'dressed'), glass = p.get(pane, 'glass')
  const outline = opening(t.half + 0.03, t.sill - 0.02, t.spring, t.rise + 0.03, 16)
  const shape = poly(new THREE.Shape(), outline)
  for (const h of t.holes) shape.holes.push(poly(new THREE.Path(), h))
  stone.slab(shape, x - 0.13, x + 0.13, 0.05, 1)
  for (const r of t.rims) for (const s of [-1, 1]) stone.sweep(lift(r.path, x + s * 0.12), [1, 0, 0], rollProfile(0.045, 5), r.closed)
  for (let i = 0; i < 2; i++) stone.sweep([[face + i * 0.24, t.sill, -t.half], ...lift(archPoints(t.half, t.rise, t.spring, 16), face + i * 0.24), [face + i * 0.24, t.sill, t.half]], [1, 0, 0], rollProfile(0.1 - i * 0.03, 7))
  stone.quad([face - 0.12, t.sill - 0.12, -t.half - 0.1], [face - 0.12, t.sill - 0.12, t.half + 0.1], [x, t.sill + 0.12, t.half + 0.1], [x, t.sill + 0.12, -t.half - 0.1])
  const w = t.half * 2, h = t.spring + t.rise - t.sill
  const geo = new THREE.ShapeGeometry(poly(new THREE.Shape(), outline), 1)
  const u = geo.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + t.half) / w, (u.getY(i) - t.sill) / h)
  // Seen from inside, so it faces the nave (-x).
  glass.addGeometry(geo, (a, b) => [x, b, a], () => [-1, 0, 0])
}

/** Four severies meeting on the diagonals, intrados and extrados. */
function vaultCell(under: MeshBuilder, over: MeshBuilder, a: number, b: number, cx: number, Y: (x: number, z: number) => number, thick: number, coarse = false) {
  const nu = coarse ? 4 : 16, nv = coarse ? 4 : 14
  for (const dir of [0, 1, 2, 3]) {
    const f = (lift: number) => (u: number, v: number): Vec3 => {
      const s = Math.max(1e-4, Math.sin(u * Math.PI / 2)), t = Math.sin((v - 0.5) * Math.PI)
      let x: number, z: number
      if (dir < 2) { const k = dir ? -1 : 1; x = k * s * a; z = k * s * t * b } else { const k = dir === 2 ? 1 : -1; z = k * s * b; x = -k * s * t * a }
      return [cx + x, Y(x, z) + lift, z]
    }
    const len = dir < 2 ? a : b, wide = dir < 2 ? b : a
    const uv = (u: number, v: number): P2 => [Math.sin(u * Math.PI / 2) * len, (v - 0.5) * wide * 2.4]
    under.surface(nu, nv, f(0), uv, false)
    if (!coarse) over.surface(8, 8, f(thick), uv, true)
  }
}
