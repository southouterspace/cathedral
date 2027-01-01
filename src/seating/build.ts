import * as THREE from 'three'
import { walled, type Yard } from '../build/front'
import type { Step } from '../build/fittings'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { shaft, type Pieces } from '../build/pieces'
import { archPoints, ccw, foil, opening, poly } from '../build/shapes'
import type { Plan } from '../model/plan'
import type { SeatingDesign } from './design'
import { DEEP, LEDGE, type Row, type Seats } from './layout'

const at = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
/** Each piece is made facing -z, with the back of whoever sits there towards +z. */
const wood = (p: Pieces) => p.get('seat', 'timber')

/** A board laid along x, with the grain running its whole length. */
function plank(b: MeshBuilder, [x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3) {
  const q = (...c: [Vec3, Vec3, Vec3, Vec3]) => b.quad(...c, c.map(([x, y, z]): P2 => [y + z, x]) as [P2, P2, P2, P2])
  q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
}
/** A pinnacle as small as the furniture, ending in a bud. */
function spirelet(b: MeshBuilder, x: number, z: number, y: number, h: number, r: number) {
  const foot = h * 0.5, top = y + h
  b.box([x - r, y, z - r], [x + r, y + foot, z + r]); b.box([x - r * 1.25, y + foot, z - r * 1.25], [x + r * 1.25, y + foot + r * 0.5, z + r * 1.25])
  b.lathe([[r, y + foot + r * 0.5], [r * 0.22, top - r * 1.6], [r * 0.75, top - r * 1.2], [r * 0.6, top - r * 0.5], [r * 0.15, top - r * 0.2], [0, top]], x, z, 8)
}
/** One oak bench for so many, its back edge on the axis: shaped ends, a panelled back, a ledge for books, and a board to kneel on folded up behind it. */
function bench(p: Pieces, s: SeatingDesign, count: number, coarse: boolean) {
  const b = wood(p), h = (count * s.each + 0.1) / 2
  if (coarse) { b.box([-h, 0.1, -0.46], [h, 0.46, -0.06]); b.box([-h, 0.4, -0.06], [h, 0.9, 0]); return }
  plank(b, [-h + 0.02, 0.42, -DEEP + 0.04], [h - 0.02, 0.46, -0.06]); plank(b, [-h + 0.02, 0.32, -0.42], [h - 0.02, 0.42, -0.39])
  // The back: a rail above and below, and panels between stiles.
  plank(b, [-h + 0.02, 0.5, -0.05], [h - 0.02, 0.84, -0.03]); plank(b, [-h + 0.02, 0.42, -0.065], [h - 0.02, 0.52, -0.015]); plank(b, [-h + 0.02, 0.82, -0.075], [h - 0.02, 0.9, -0.005])
  const n = Math.max(2, Math.round((h * 2) / 0.62)); for (let i = 1; i < n; i++) { const x = -h + (i * 2 * h) / n; b.box([x - 0.03, 0.5, -0.06], [x + 0.03, 0.84, -0.018]) }
  // Each end is one plank, cut to a shoulder and rising to a rounded head.
  const end: P2[] = [[-DEEP + 0.02, 0], [0, 0], [0, 0.88], [-0.012, 0.93], [-0.045, 0.965], [-0.085, 0.955], [-0.11, 0.91], [-0.13, 0.82], [-0.17, 0.72], [-0.24, 0.655], [-0.33, 0.635], [-0.42, 0.63], [-DEEP + 0.035, 0.6], [-DEEP + 0.02, 0.55]]
  for (const x of [-h, h - 0.055]) { b.slab(poly(new THREE.Shape(), ccw(end)), x, x + 0.055, 0, 1); b.box([x - 0.012, 0, -DEEP], [x + 0.067, 0.07, 0.015]) }
  const legs = Math.floor((h * 2) / 2.2); for (let i = 1; i <= legs; i++) { const x = -h + (i * 2 * h) / (legs + 1); b.box([x - 0.025, 0, -0.42], [x + 0.025, 0.42, -0.06]) }
  plank(b, [-h + 0.06, 0.74, -0.03], [h - 0.06, 0.762, 0.1])
  if (s.kneel === 'yes') { plank(b, [-h + 0.1, 0.1, 0], [h - 0.1, 0.27, 0.035]); p.get('seat', 'linen').box([-h + 0.14, 0.12, 0.035], [h - 0.14, 0.25, 0.06]) }
}
/** A chair of turned wood with a seat of rushes, its middle on the axis. */
function chair(p: Pieces, kneel: boolean) {
  const b = wood(p), w = 0.2, back = 0.21, front = -0.2
  for (const x of [-w, w]) { b.lathe([[0.016, 0], [0.019, 0.2], [0.016, 0.42], [0.019, 0.46], [0, 0.465]], x, front, 6); b.lathe([[0.016, 0], [0.019, 0.42], [0.016, 0.7], [0.019, 0.9], [0.01, 0.935], [0, 0.94]], x, back, 6) }
  for (const [y, h] of [[0.84, 0.065], [0.7, 0.045], [0.58, 0.045]]) plank(b, [-w, y, back - 0.01], [w, y + h, back + 0.008])
  for (const y of [0.16, 0.28]) { plank(b, [-w, y, front - 0.009], [w, y + 0.018, front + 0.009]); for (const x of [-w, w]) b.box([x - 0.009, y + 0.03, front], [x + 0.009, y + 0.048, back]) }
  p.get('seat', 'rush').box([-w - 0.012, 0.425, front - 0.012], [w + 0.012, 0.458, back - 0.015])
  if (kneel) plank(b, [-w, 0.14, back + 0.01], [w, 0.16, back + 0.08])
}
function chairs(p: Pieces, s: SeatingDesign, count: number) { const b = wood(p), h = (count * s.each) / 2; plank(b, [-h, 0.4, -0.44], [h, 0.46, -0.05]); plank(b, [-h, 0.56, -0.05], [h, 0.92, -0.02]) }

/** A stone bench at the foot of the wall, whose face is on the axis and whose front looks towards -x. */
function ledge(p: Pieces, long: number, coarse: boolean) {
  const b = p.get('seat', 'dressed'), h = long / 2, d = LEDGE.deep, y = LEDGE.high
  b.box([-d + 0.05, 0, -h + 0.03], [0.04, y - 0.1, h - 0.03]); b.box([-d, y - 0.1, -h], [0.04, y, h])
  if (!coarse) { b.box([-d + 0.02, 0, -h], [0.04, 0.09, h]); b.box([-d + 0.025, y - 0.14, -h + 0.015], [0.04, y - 0.1, h - 0.015]) }
}

/** Three seats of stone under gables for the priest and his ministers. They look north, and the one nearest the altar stands highest. */
function sedilia(p: Pieces, x: number, z: number, coarse: boolean) {
  p.from(at(x, 0, z), () => {
    const b = p.get('seat', 'dressed'), wide = 0.8, half = wide * 1.5, deep = 0.72, top = 2.55
    b.box([-0.1, 0, -half - 0.12], [0.02, top + 0.5, half + 0.12])
    // Side by side from east to west: the priest, the deacon, the subdeacon.
    for (let i = 0; i < 3; i++) { const c = (i - 1) * wide, up = (2 - i) * 0.12; if (up) b.box([-deep - 0.25, 0, c - wide / 2], [-0.1, up, c + wide / 2], true); b.box([-0.52, up, c - wide / 2 + 0.05], [-0.1, up + 0.45, c + wide / 2 - 0.05], true); if (!coarse) b.box([-0.56, up + 0.41, c - wide / 2 + 0.05], [-0.1, up + 0.47, c + wide / 2 - 0.05]) }
    if (coarse) { b.box([-deep, top - 0.3, -half], [-0.1, top + 0.3, half]); return }
    for (let i = 0; i <= 3; i++) { const c = (i - 1.5) * wide, out = i === 0 || i === 3; b.box([out ? -deep : -0.5, 0, c - 0.05], [-0.1, out ? top : 0.95, c + 0.05]); shaft(b, 0.045, 0, top - 0.72, -deep, c, { base: 0.12, cap: 0.16, seg: 10, leaves: 5 }) }
    // The canopy: a pointed arch and a pierced gable over each, with a pinnacle between.
    for (let i = 0; i < 3; i++) { const c = (i - 1) * wide, h = wide / 2, a = h - 0.07; b.slab(walled([[c - h, top - 0.72], [c - h, top - 0.1], [c, top + 0.75], [c + h, top - 0.1], [c + h, top - 0.72], ...archPoints(a, a * 1.35, top - 0.72, 8, c).reverse()], [foil(c, top + 0.2, 0.13, 3)]), -deep - 0.05, -deep + 0.05, 0, 1) }
    b.box([-deep + 0.05, top - 0.14, -half], [-0.1, top - 0.04, half])
    for (let i = 0; i <= 3; i++) spirelet(b, -deep, (i - 1.5) * wide, top - 0.72, 1.75, 0.055)
  })
}
/** The bishop's seat, north of the altar: oak, high in the back, with arms, upon three steps. */
function throne(p: Pieces, x: number, z: number, coarse: boolean): Omit<Step, 'r'>[] {
  const rise = 0.16, steps = [0, 1, 2].map(i => ({ x0: x, x1: x + 1.75 - i * 0.32, z0: z - 1.15 + i * 0.25, z1: z + 1.15 - i * 0.25, y: (i + 1) * rise }))
  for (const [i, s] of steps.entries()) p.get('seat', 'dressed').box([s.x0, i * rise, s.z0], [s.x1, s.y, s.z1], true)
  p.from(at(x, 3 * rise, z), () => {
    const b = wood(p); if (coarse) { b.box([0, 0, -0.45], [0.12, 2.2, 0.45]); b.box([0.12, 0, -0.45], [0.7, 0.5, 0.45]); return }
    b.slab(walled([[-0.45, 0], [0.45, 0], [0.45, 1.85], [0, 2.5], [-0.45, 1.85]], [foil(0, 1.93, 0.16, 4)]), 0, 0.07, 0, 1)
    b.slab(walled([[-0.33, 0.62], [0.33, 0.62], [0.33, 1.42], [0, 1.72], [-0.33, 1.42]], [opening(0.24, 0.72, 1.2, 0.34, 8)]), 0.07, 0.1, 0, 1)
    b.box([0.07, 0, -0.42], [0.62, 0.42, 0.42]); b.box([0.07, 0.42, -0.45], [0.66, 0.47, 0.45]); p.get('seat', 'azure').box([0.1, 0.47, -0.34], [0.6, 0.54, 0.34])
    for (const k of [1, -1]) { b.box([0.07, 0.47, k * 0.4 - 0.035], [0.6, 0.74, k * 0.4 + 0.035]); b.box([0.07, 0.74, k * 0.4 - 0.05], [0.67, 0.79, k * 0.4 + 0.05]); shaft(b, 0.035, 0, 0.74, 0.62, k * 0.4, { base: 0.06, cap: 0.1, seg: 8, leaves: 4 }); spirelet(b, 0.04, k * 0.45, 0, 2.55, 0.05); p.get('seat', 'gold').lathe([[0, 0], [0.04, 0.025], [0.048, 0.06], [0, 0.105]].map(([r, y]): P2 => [r, y + 0.785]), 0.62, k * 0.4, 10) }
  })
  return steps
}

/** What a church holds for people to sit on, in sets of pieces that are alike: for each, where they stand and how one is made. */
export function furniture(s: SeatingDesign, q: Seats, coarse: boolean): { name: string; at: { x: number; z: number; turn: number; id: string }[]; work: (y: Yard) => void }[] {
  const rows = q.blocks.flatMap(b => b.rows.map(r => ({ ...r, block: b.id }))), sets = new Map<number, (Row & { block: string })[]>(), loose = rows.filter(r => r.kind === 'chairs')
  for (const r of coarse ? rows : rows.filter(r => r.kind === 'benches')) { const k = r.count + (r.kind === 'chairs' ? 1000 : 0); (sets.get(k) ?? sets.set(k, []).get(k)!).push(r) }
  const out = [...sets].map(([k, at]) => ({ name: `${k > 999 ? 'chairs' : 'benches'} ${k % 1000}`, at: at.map(r => ({ x: r.x, z: r.z, turn: r.turn, id: r.block })), work: ({ p }: Yard) => (k > 999 ? chairs(p, s, k - 1000) : bench(p, s, k, coarse)) }))
  if (!coarse && loose.length) out.push({ name: 'chairs', at: loose.flatMap(r => r.seats.map(c => ({ x: c.x, z: c.z, turn: r.turn, id: r.block }))), work: ({ p }) => chair(p, s.kneel === 'yes') })
  if (q.ledges.length) out.push({ name: 'wall bench', at: q.ledges.map(l => ({ x: l.x, z: l.z, turn: l.turn, id: 'ledge' })), work: ({ p }) => ledge(p, q.ledges[0].long, coarse) })
  return out
}
/** The seats of the clergy, raised with the choir where a hall of columns lies under it. */
export function clergy(s: SeatingDesign, q: Seats, l: Plan, p: Pieces, coarse: boolean): Step[] {
  const up = l.crypt?.kind === 'hall' ? l.crypt.raise : 0; let steps: Step[] = []
  p.from(at(0, up, 0), () => { if (s.sedilia === 'yes' && q.sedilia.fits) sedilia(p, q.sedilia.x, q.sedilia.z, coarse); if (s.throne === 'yes' && q.throne.fits) steps = throne(p, q.throne.x, q.throne.z, coarse).map(t => ({ ...t, y: t.y + up })) })
  return steps
}
