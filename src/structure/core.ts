import { derive, m, type BayDesign } from '../model/params'
import { clearAt, coreIn, meanArea } from '../model/shaft'
import { GROUND, heldStone, INNER, type Material } from './hidden.materials'
import { solver, type Bar, type Frame, type V3 } from './frame'
import { kinAt, quarryAt, rockAt, type StonePlace } from '../masonry/quarries'
import { bendingLimit, box, props, round, type Cut } from './section'
import type { ArchStrip } from './thrust'

/**
 * What may stand unseen inside the stone and the wood: precast concrete with its bars, steel, ties in the roof and piles
 * in the ground. Nothing here changes how the church looks. The facing is weighed and trusted with nothing else.
 */
type Dims = ReturnType<typeof derive>
export interface Core { cut: Cut; mat: Material }

const cased = (v: string) => v === 'concrete' || v === 'steel' || v === 'tendons'
/** True when anything at all is hidden in the design. */
export const isHidden = (d: BayDesign) => d.pierCore !== 'solid' || d.vaultCore !== 'solid' || d.flyerCore !== 'solid' || d.buttressCore !== 'solid' || d.towerCore !== 'solid' || d.waveCore !== 'solid' || d.roofFrame !== 'oak' || d.foundation !== 'footings'

/** Stone that carries itself, pressed together by tendons in ducts bored through it. Nothing stands round it. */
/** A stone of the library is as strong beside its kind when it is pressed as when it is not. */
const heldAt = (d: BayDesign, place: StonePlace): Material => { const kin = heldStone(kinAt(d, place)); if (!quarryAt(d, place)) return kin; const r = rockAt(d, place); return { ...kin, name: `${r.name} held by tendons`, density: r.density, comp: r.strength * 1.15, tone: r.tone } }
export const pressed = (d: BayDesign, place: StonePlace, deep: number, wide: number, circle = false): Core => ({ cut: circle ? round(deep, { squeeze: d.squeeze }) : box(deep, wide, { squeeze: d.squeeze }), mat: heldAt(d, place) })
/** The room that the facing leaves, filled with concrete and bars, or with a steel box that takes four fifths of it. */
export function fill(kind: 'concrete' | 'steel', d: BayDesign, deep: number, wide: number, circle = false): Core {
  const f = 2 * m(d.facing), D = Math.max(0.15, deep - f), B = Math.max(0.15, wide - f)
  if (kind === 'concrete') return { cut: circle ? round(D, { bar: d.rebar / 100 }) : box(D, B, { bar: d.rebar / 100 }), mat: INNER.concreteC50 }
  const plate = (s: number) => Math.min(0.1, Math.max(0.012, s / 18)), h = D * 0.8, b = B * 0.8
  return { cut: circle ? round(h, { wall: plate(h) }) : box(h, b, { wall: plate(Math.min(h, b)) }), mat: INNER.steelS355 }
}
export const pierCore = (d: BayDesign, D: number): Core | null => (d.pierCore === 'tendons' ? pressed(d, 'pier', D, D, true) : cased(d.pierCore) ? fill(d.pierCore as 'steel', d, D, D, true) : null)
/** The column goes on up inside the wall, between the windows. */
export const wallCore = (d: BayDesign, g: Dims, wide: number): Core | null => (d.pierCore === 'tendons' ? pressed(d, 'wall', g.tw + 0.5, wide) : cased(d.pierCore) ? fill(d.pierCore as 'steel', d, g.tw + 0.5, Math.min(clearAt(coreIn(d), 1), wide)) : null)
export const massCore = (d: BayDesign, deep: number, wide: number): Core | null => (d.buttressCore === 'tendons' ? pressed(d, 'buttress', deep, wide) : d.buttressCore === 'concrete' ? fill('concrete', d, deep, wide) : null)
export const flyerCore = (d: BayDesign, deep: number, wide: number): Core => (d.flyerCore === 'tendons' ? pressed(d, 'buttress', deep, wide) : fill('concrete', d, deep, wide))
/** Two half ribs reach each pier from either side. The stone below them is cast on. */
export const ribCore = (d: BayDesign, g: Dims): Core => (d.vaultCore === 'tendons' ? pressed(d, 'web', g.web + g.rib, 2 * g.rib * 0.87) : { cut: box(Math.max(0.12, g.web + g.rib - m(d.facing)), Math.max(0.1, 2 * (g.rib * 0.87 - 2 * m(d.facing) * 0.5)), { bar: d.rebar / 100 }), mat: INNER.concreteC50 })

/** Weight of a metre of a cased part, N: the facing in its own stone, the core in its own stuff, and nothing where a steel box is hollow. */
export function caseWeight(area: number, core: Core | null, density: number) {
  if (!core) return area * density * 9.81
  const { cut, mat } = core, room = mat.kind === 'steel' ? (cut.shape === 'round' ? (Math.PI / 4) * (cut.d / 0.8) ** 2 : (cut.d * cut.b) / 0.64) : props(cut).A
  return (Math.max(0, area - room) * density + props(cut).A * mat.density) * 9.81
}

/** A section's bending limit read from a table, since the search for the kindest thrusts asks for it many thousands of times. */
export function quick({ cut, mat }: Core) {
  const limit = bendingLimit(cut, mat), { A } = props(cut), top = A * (mat.comp - cut.squeeze + cut.bar * 435) * 1e6, bottom = -A * (mat.kind === 'steel' ? mat.tens : cut.bar * 435 + cut.squeeze) * 1e6, n = 160
  const table = Float64Array.from({ length: n + 1 }, (_, i) => limit(bottom + ((top - bottom) * i) / n))
  return (N: number) => { const t = ((N - bottom) / (top - bottom)) * n, i = Math.floor(t); return i < 0 || i >= n ? 0 : table[i] + (table[i + 1] - table[i]) * (t - i) }
}
export type Limit = ReturnType<typeof quick>
const MOST = 12
/** How many times over the section could carry its thrust and bending, growing together, as the frame leans towards `critical`. */
export function holds(limit: Limit, N: number, M: number, critical = Infinity) {
  const ok = (k: number) => k < critical && M * k <= limit(N * k) * (1 - k / critical)
  if (ok(MOST)) return MOST
  let lo = 0, hi = MOST
  for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (ok(k)) lo = k; else hi = k }
  return lo
}

type Fit = (s: ArchStrip, H: number) => { gap: number }
/**
 * An arch with bars in it need not keep its line of thrust inside the stone: the line may stray as far as the section can
 * bend. For every push H this finds how many times over the load could be carried.
 */
export function barred(s: ArchStrip, V: number[], limit: Limit, fit: Fit, scale: number) {
  const mid = s.lo.map((l, i) => (l + s.hi[i]) / 2)
  const at = (H: number) => {
    const ok = (k: number) => {
      const lo: number[] = [], hi: number[] = []
      for (let i = 0; i < s.x.length; i++) { const N = Math.hypot(H, V[i]) * k, e = limit(N) / (H * k); if (N > 0 && e <= 0) return false; lo.push(mid[i] - e); hi.push(mid[i] + e) }
      return fit({ x: s.x, lo, hi, M: s.M }, H).gap >= 0
    }
    if (ok(MOST)) return MOST
    let a = 0, b = MOST
    for (let i = 0; i < 9; i++) { const k = (a + b) / 2; if (ok(k)) a = k; else b = k }
    return a
  }
  const tried = Array.from({ length: 34 }, (_, i) => { const H = scale * 0.02 * 1500 ** (i / 33); return { H, k: at(H) } }), best = tried.reduce((a, b) => (b.k > a.k ? b : a))
  // Pushes that keep a fair margin are all open to it; the frame takes whichever suits it.
  const fair = tried.filter(t => t.k >= Math.min(1.7, best.k * 0.97))
  return { at, safety: best.k, range: [fair[0].H, fair[fair.length - 1].H] as [number, number] }
}

/** Pull that a tie across the roof may be asked for in each bay, N: two thirds of what it can bear. An oak roof only props. */
export const TIE = { oak: 0, glulam: 0.7e6, steel: 1.3e6 } as const

/**
 * How many times the loads could grow before piers and buttresses bow or lean over together. One side of one bay stands
 * for all: every bay leans alike, so a tie across the nave is no help, and only the aisle and the flyers are.
 */
export function steadiness(d: BayDesign, g: Dims, N: { pier: (y: number) => number; mass: (y: number) => number }, flyers: boolean, stages: { y0: number; y1: number; x0: number; x1: number }[], /** Stone in the pier at each height. */ area: (y: number) => number) {
  const nodes: V3[] = [], bars: Bar[] = [], loads: number[] = [], held = new Set<number>()
  // Plain masonry keeps about half its stiffness once its joints begin to open.
  const stiff = (c: Core | null, I: number, A: number) => (c ? { E: c.mat.E * 1e9 * c.mat.lasting, I: props(c.cut).I, A: props(c.cut).A } : { E: 7e9, I: I / 2, A })
  const post = (x: number, ys: number[], at: (y: number) => { E: number; I: number; A: number }, load: (y: number) => number) => {
    const first = nodes.length
    ys.forEach((y, i) => { nodes.push([x, y, 0]); if (i) { const mid = (y + ys[i - 1]) / 2; bars.push({ a: first + i - 1, b: first + i, ...at(mid) }); loads.push(load(mid)) } })
    for (let k = 0; k < 6; k++) held.add(first * 6 + k)
    return (y: number) => first + ys.reduce((b, v, i) => (Math.abs(v - y) < Math.abs(ys[b] - y) ? i : b), 0)
  }
  const steps = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 1)) / n), wide = Math.max(1.4, g.L * (1 - d.windowWidth) * 0.8)
  const shape = coreIn(d), wall = wallCore(d, g, wide)
  const p = post(g.a, [0, ...steps(0, g.capital, 3), g.arcadeTop, ...steps(g.arcadeTop, g.wallTop, 6)], y => (y < g.capital ? stiff(pierCore(d, clearAt(shape, y / g.capital)), area(y) ** 2 / (4 * Math.PI), area(y)) : stiff(wall, (wide * g.tw ** 3) / 12, wide * g.tw)), N.pier)
  const top = Math.max(g.buttressTop, g.arcadeTop + 0.5)
  const b = post(g.outer + g.bd / 2, [0, ...steps(0, g.arcadeTop, 3), ...steps(g.arcadeTop, top, 3)], y => { const s = stages.find(t => y >= t.y0 && y <= t.y1) ?? stages[stages.length - 1], w = s.x1 - s.x0; return stiff(massCore(d, w, g.bw), (g.bw * w ** 3) / 12, g.bw * w) }, N.mass)
  const strut = (a: number, c: number) => { bars.push({ a, b: c, E: 1e10, A: 0.25, I: 1e-7 }); loads.push(0) }
  strut(p(g.arcadeTop), b(g.arcadeTop))
  if (flyers) for (const t of g.tiers) strut(p(t.y), b(Math.min(top, t.y - g.slope * (g.flyX1 - g.flyX0))))
  // Along the church the walls hold it, so it may only move across.
  nodes.forEach((_, i) => { for (const k of [2, 3, 4]) held.add(i * 6 + k) })
  const frame: Frame = { nodes, bars, held }
  return solver(frame).buckling(loads.map(n => ({ N: n, Ma: 0, Mb: 0, V: 0 })), 20)
}

/** Bored piles 0.9 m thick and 24 m long, three widths apart, under one slab from the nave pier to the buttress. */
export const PILE = { d: 0.9, long: 24, apart: 2.7 }
export function pileLimit(d: BayDesign) { const s = GROUND[d.soil], shaft = d.soil === 'rock' ? 3 : PILE.long; return (Math.PI * PILE.d * shaft * s.grip + (Math.PI / 4) * PILE.d ** 2 * s.point) * 1e3 }
/** Presses on each row of piles across one bay, from the loads that come down on the slab: [load, place]. */
export function onPiles(d: BayDesign, g: Dims, loads: [number, number][]) {
  const x0 = g.a - g.D, x1 = g.outer + g.bd, across = Math.max(2, Math.floor((x1 - x0) / PILE.apart) + 1), along = Math.max(1, Math.floor(g.L / PILE.apart)), mid = (x0 + x1) / 2
  const xs = Array.from({ length: across }, (_, i) => mid + (i - (across - 1) / 2) * PILE.apart), I = xs.reduce((s, x) => s + (x - mid) ** 2, 0) * along
  // The slab itself, 1.5 m thick, rides on them too.
  const n = loads.reduce((s, l) => s + l[0], 0) + (x1 - x0) * g.L * 1.5 * 25e3, M = loads.reduce((s, [f, x]) => s + f * (x - mid), 0), most = Math.max(...xs.map(x => n / (across * along) + (M * (x - mid)) / I)), least = Math.min(...xs.map(x => n / (across * along) + (M * (x - mid)) / I))
  return { most, least, xs, count: across * along, safety: pileLimit(d) / Math.max(1, most) }
}

/** What one bay, both its sides, asks of the quarry and the crane. Volumes m³, weights t. */
export interface Making { stone: number; core: number; blocks: number; pieces: number }
/** A block two masons can set is taken as 0.15 m³. Precast pieces follow PCI's Designer's Notebook 11: about 12 m² of face, or 20 t. */
export function making(d: BayDesign): Making {
  const g = derive(d), f = m(d.facing), out: Making = { stone: 0, core: 0, blocks: 0, pieces: 0 }, two = 2
  const part = (volume: number, face: number, inside: string) => {
    // Pressed stone comes to the site in pieces as heavy as a casting, all of them stone.
    if (inside === 'tendons') { out.stone += two * volume; out.pieces += two * Math.ceil((volume * 2.4) / 20); return }
    if (!cased(inside) && inside !== 'ornament') { out.stone += two * volume; out.blocks += (two * volume) / 0.15; return }
    const skin = Math.min(volume * 0.9, face * f), t = (volume - skin) * 2.5
    out.stone += two * skin; out.core += two * t; out.pieces += two * Math.ceil(Math.max(face / 12, (t + skin * 2.3) / 20))
  }
  const pier = d.pierCore, light = 2 * g.arcHalf * d.windowWidth * (g.H - g.triTop) * 0.78
  const shape = coreIn(d); part(meanArea(shape) * g.capital, Math.PI * (shape.foot + shape.top) * g.capital, pier)
  out.stone += two * d.pierShafts * (Math.PI / 8) * m(d.shaftDiameter) ** 2 * g.capital
  const wall = Math.max(1, g.L * (g.wallTop - g.triTop) - light) + g.L * (g.triTop - g.arcadeTop) * 0.62 + Math.max(1, g.L * (g.arcadeTop - g.capital) - g.arcHalf * 2 * g.arcadeRise * 0.72)
  part(wall * g.tw, wall * 2, pier)
  // The vault curves, so it has about a third more surface than the floor it covers.
  const web = g.va * g.L * 1.35, aisle = g.A * g.L * 1.35, ribs = (2 * Math.hypot(g.va, g.vb) + g.va) * 1.25
  part(web * g.web + aisle * g.web * 0.8 + ribs * g.rib ** 2 * 0.75, web + aisle, d.vaultCore)
  part(g.bd * 0.86 * g.bw * g.buttressTop, 2 * (g.bd * 0.86 + g.bw) * g.buttressTop, d.buttressCore)
  const arm = Math.hypot(1, g.slope) * (g.flyX1 - g.flyX0)
  for (const t of g.tiers) part(arm * t.depth * 1.25 * g.fw, arm * 2 * (t.depth * 1.25 + g.fw), d.flyerCore)
  return out
}
