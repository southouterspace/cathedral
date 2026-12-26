import * as THREE from 'three'
import type { ModernDesign } from '../modern/design'
import { plan, wedges } from '../modern/members'
import { overhang } from '../modern/analyse'
import { buildModern } from '../modern/shape'
import type { BayDesign, Dims } from '../model/params'
import { lay, type Plan } from '../model/plan'
import type { Place } from './church'
import { crucifix } from './figures'
import { furnish } from './fittings'
import { nicheAt, type Niche, type Yard } from './front'
import { merge, PICK, type Packed, type Shape } from './pack'
import { Pieces, type Piece } from './pieces'
import { kindOf } from './stone'

/** A design for the viewer. When a modern church is to be built, it travels with the design whose sun, glass and furniture it borrows. */
export type Built = BayDesign & { modern?: ModernDesign }

/** Sheets of glass that the colour of the place is laid over. */
export const HUES = 6
/** A sheet covers this many metres of window. */
const SHEET = 3.2

/**
 * The modern church told in the words of the older one: vessel, aisles, arms and apse. With these the light, the walk, the
 * echo and the drawings can treat both alike.
 */
export function modernPlan(d: ModernDesign, base: BayDesign): { l: Plan; g: Dims } {
  const p = plan(d), old = lay(base), hall = d.structure === 'hall', f = d.naveSpan / 2, round = !hall && d.apse === 'round', out = hall ? f : p.out, wide = hall ? 0 : overhang(d), low = hall || d.aisleSpan <= 0 ? d.height : d.aisleHeight
  const L = d.bayLength, D = hall ? d.archFoot : d.columnDiameter, total = Math.round(d.bays), c = hall ? L / 2 : p.c, far = -p.east + (round ? f + wide : 0) + 1
  const g: Dims = { ...old.g, N: d.naveSpan, L, H: d.height, total: 2 * out, a: f, va: f, vb: L / 2, tw: wide / 0.35, D, spring: d.height * 0.7, vaultRise: d.height * 0.3, capital: Math.min(9, d.height * 0.25), arcadeTop: low, triTop: low + 1, wallTop: d.height * (hall ? 1.02 : 1.08), roofRise: 0.5, aisleTop: low, outer: out, outerWall: 1, bd: 3, bw: 2, buttressTop: low, tiers: [] }
  const l: Plan = {
    ...old, g, cornerBay: g, apseBay: g, nave: hall ? Math.ceil(total / 2) : Math.ceil(total * 0.7), choir: hall ? Math.floor(total / 2) : total - Math.ceil(total * 0.7), transept: Math.max(0, Math.round(d.transept)), sides: round ? wedges(d) : 3, corner: c, west: p.west, east: -p.east, south: hall ? 0 : Math.max(p.reach, 0),
    half: Math.PI / (2 * (round ? wedges(d) : 3)), ring: round ? f + wide : 0.1, chapels: false, far, front: 1.5, portal: 2, towerIn: f, towerOut: out, towerMid: 0, towerTop: d.towerHeight, spire: 0, length: p.west + far,
  }
  return { l, g }
}

/** What stands on the floor of a modern church: the altar on its steps under a hanging canopy, benches, font and lights. */
function furniture(d: ModernDesign, base: BayDesign, l: Plan) {
  const g = l.g, p = new Pieces(), niches: Niche[] = [], round = d.structure === 'forest' && d.apse === 'round'
  // The furniture keeps the size of the people who use it, however wide the church.
  const a = Math.min(g.a, 9), east = l.east - (round ? 0 : Math.min(l.east * 0.35, g.a * 0.35 + 3)), small: Plan = { ...l, east, choir: 0, nave: l.nave, g: { ...g, a, D: Math.min(g.D, 1.5), H: d.height } }
  const y: Yard = { d: { ...base, choirScreen: 'open', stalls: 'no', corona: 0, floorPattern: 'plain', labyrinth: l.nave * g.L > 40 ? base.labyrinth : 'no' }, l: small, p, coarse: false, niches }
  const fitted = furnish(y), zA = -east + a * 0.12, steps = Math.round(base.altarSteps) * 0.17
  // ---- Over the altar hangs a ring of gold and lamps, and beneath it the Crucified, as over the altar of the Sagrada Família.
  const R = Math.min(4.6, Math.max(2.4, g.a * 0.3)), cy = Math.min(d.height * 0.42, 9 + R * 0.5), gold = () => p.get('fitting', 'gold'), n = 7 * 8
  gold().lathe([[R, cy], [R + 0.1, cy + 0.12], [R * 0.82, cy + 0.85], [R * 0.8, cy + 0.85], [R - 0.08, cy + 0.06], [R, cy]], 0, zA, n)
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, x = Math.cos(t) * R, z = zA + Math.sin(t) * R
    p.get('fitting', 'iron').lathe([[0.008, cy - 0.5 - 0.12 * (i % 2)], [0.008, cy]], x, z, 4); p.get('fitting', 'flame').lathe([[0, cy - 0.66 - 0.12 * (i % 2)], [0.05, cy - 0.58 - 0.12 * (i % 2)], [0, cy - 0.5 - 0.12 * (i % 2)]], x, z, 6)
    if (i % 8 === 0) p.get('fitting', 'iron').sweep([[x * 0.86, cy + 0.7, zA + Math.sin(t) * R * 0.86], [0, cy + 5.5, zA]], [Math.sin(t), 0, -Math.cos(t)], [[-0.012, 0], [0, 0.014], [0.012, 0], [0, -0.014]])
  }
  p.get('fitting', 'iron').lathe([[0.025, cy + 5.4], [0.025, d.height * 0.98]], 0, zA, 6)
  const big = Math.min(4.2, cy - steps - 3.4)
  p.from(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, cy - big - 0.1, zA + 0.9), () => crucifix(p.get('fitting', 'timber'), gold(), p.get('fitting', 'linen'), gold(), big))
  fitted.lamps.push({ x: 0, y: cy - 0.8, z: zA + 0.6, power: 1.6 })
  for (const k of [1, -1]) {
    const x = k * Math.min(5.6, a * 0.7), z = zA + 0.6
    p.get('fitting', 'marble').box([x - 0.6, 0, z - 0.6], [x + 0.6, 1.1, z + 0.6]); niches.push(nicheAt(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 1.1, z), 2.3, k < 0 ? 'mary' : 'john'))
  }
  // ---- Benches of oak in two blocks, with a way down the middle for the procession.
  const bench = new Pieces(), oak = bench.get('fitting', 'timber'), long = Math.min(9, g.a - g.D * 0.8 - 1.6)
  if (long > 2) for (const k of [1, -1]) { const x0 = k > 0 ? 1.3 : -1.3 - long, x1 = x0 + long; oak.box([x0, 0.4, -0.2], [x1, 0.45, 0.22]); oak.box([x0, 0.45, 0.2], [x1, 0.92, 0.25]); oak.box([x0, 0.16, 0.5], [x1, 0.2, 0.72]); for (const x of [x0, (x0 + x1) / 2, x1]) oak.box([x - 0.04, 0, -0.2], [x + 0.04, 0.95, 0.27]) }
  const from = Math.max(-l.corner + 1, zA + 9), to = l.west - Math.max(8, g.L), rows: Place[] = []
  for (let z = from; z < Math.min(to, from + 90); z += 1.05) rows.push({ x: 0, z, turn: 0, id: `bench ${rows.length + 1}` })
  return { pieces: p.build().filter(q => q.part !== 'floor' || q.finish !== 'paving'), benches: long > 2 ? bench.build() : [], rows, fitted, niches }
}

const pack = (d: BayDesign, list: Piece[]) => merge(list.map(p => ({ g: p.geometry, kind: kindOf(d, p.part, p.finish) })))

/** Glass is lit from its back, so its face must look into the church: towards the middle and down. */
function faceInwards(p: Packed) {
  const { pos, nor, idx } = p, turned = new Uint8Array(pos.length / 3)
  for (let t = 0; t < idx.length; t += 3) {
    const at = (k: number, i: number) => pos[idx[t + k] * 3 + i], u = [0, 1, 2].map(i => at(1, i) - at(0, i)), v = [0, 1, 2].map(i => at(2, i) - at(0, i))
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], big = Math.hypot(...n) || 1, c = [0, 1, 2].map(i => (at(0, i) + at(1, i) + at(2, i)) / 3)
    const out = (n[0] * c[0] + n[1] * c[1] + n[2] * c[2]) / big
    if (Math.abs(out) < 1e-3 ? n[2] <= 0 : out < 0) continue
    const k = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = k
    for (let j = 0; j < 3; j++) { const q = idx[t + j]; if (!turned[q]) { turned[q] = 1; for (let i = 0; i < 3; i++) nor[q * 3 + i] *= -1 } }
  }
}
/** Bays that repeat are built a hand longer than they are, so that no light slips between them. */
const LAPPED = new Set(['nave vault', 'clerestory', 'tall walls', 'aisle vault', 'shells'])

export function modernShape(d: ModernDesign, base: BayDesign): Shape {
  const { l, g } = modernPlan(d, base), stone: Record<string, Packed> = {}, glass: Record<string, Packed> = {}, flame: Record<string, Packed> = {}, places: Record<string, Place[]> = {}
  for (const s of buildModern(d).sets) {
    places[s.name] = s.at.map((p, i) => ({ ...p, id: `${s.name}, ${i + 1}` }))
    if (s.stone.idx.length) stone[s.name] = s.stone
    if (s.glass.idx.length) { glass[s.name] = s.glass; s.glass.kind.fill(HUES * PICK); for (let i = 0; i < s.glass.uv.length; i++) s.glass.uv[i] /= SHEET; faceInwards(s.glass) }
    if (LAPPED.has(s.name)) { const k = 1 + 0.24 / d.bayLength; for (let i = 2; i < s.stone.pos.length; i += 3) s.stone.pos[i] *= k }
  }
  const f = furniture(d, base, l), fire = f.pieces.filter(p => p.finish === 'flame')
  places.fittings = [{ x: 0, z: 0, turn: 0, id: 'fittings' }]; stone.fittings = pack(base, f.pieces.filter(p => p.finish !== 'flame')); if (fire.length) flame.fittings = pack(base, fire)
  if (f.benches.length && f.rows.length) { places.benches = f.rows; stone.benches = pack(base, f.benches) }
  const wide = Math.max(l.south, g.outer + (d.ornament === 'gothic' ? d.aisleSpan * 0.6 + 3 : 3)), top = Math.max(d.height * 1.15, d.towerHeight)
  return { scope: 'modern', dims: g, plan: l, stone, glass, flame, places, windows: {}, sheets: { hue: { base: 0, count: HUES } }, traces: {}, niches: f.niches, fitted: f.fitted, story: [], alone: {}, box: { min: [-wide, 0, -l.far - 2], max: [wide, top, l.west + 6] }, bow: profile(d), bare: true, ...(d.structure === 'forest' ? { cross: [l.corner, (d.height * 4) / 3] as [number, number], wall: Math.max(0.35, d.height / 90) } : {}) }
}

/** How the inside of a hung, pointed or round hall draws in as it rises: the height at x is H (1 − |x / half|^k)^m. */
export const profile = (d?: ModernDesign): [number, number] => (d?.structure !== 'hall' ? [0, 1] : d.archShape === 'round' ? [2, 0.5] : d.archShape === 'pointed' ? [1.35, 0.8] : [2, 1])
