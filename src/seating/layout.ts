import { ends } from '../build/front'
import { greatSpots } from '../build/great'
import { labyrinthAt } from '../labyrinth/place'
import { opensAt } from '../chapels/beside'
import type { BayDesign } from '../model/params'
import { piers, type Plan } from '../model/plan'
import { platformOf } from '../sanctuary/place'
import type { Kind, SeatingDesign } from './design'
import { stallsOf } from './stalls'

/** How far a bench or a chair reaches from its back to its front edge, and the floor a wheelchair stands on. */
export const DEEP = 0.5, WHEEL = { wide: 0.92, deep: 1.22 }
/** Ways that run across the church, and the clear floor before the screen. */
const ACROSS = 1.6, BEFORE = 2.3
/** Floor for one person who stands, m²: five square feet, as the building codes count a standing crowd. */
export const STAND = 0.4645
/** The bench along the wall: how deep, how high, and the width each person is given. */
export const LEDGE = { deep: 0.42, high: 0.45, each: 0.56 }

export interface Seat { x: number; z: number; /** Nothing but heads stands between it and the altar. */ sees: boolean; far: number; wheel?: true }
/** A bench, or a row of chairs: its middle at the back edge, which way it is turned, and how many it holds. */
export interface Row { x: number; z: number; turn: number; count: number; kind: 'benches' | 'chairs'; /** Ways at both ends, or at one. */ open: 1 | 2; seats: Seat[] }
export interface Block { id: string; name: string; kind: Kind | 'clear'; /** Corners on the floor: least x and z, then greatest. */ box: [number, number, number, number]; rows: Row[]; wheels: Seat[]; /** Room for those who stand. */ standing: number }
export interface Ledge { x: number; z: number; turn: number; long: number; places: number }
export interface Door { name: string; wide: number }
export interface Seats {
  blocks: Block[]; ledges: Ledge[]; doors: Door[]
  /** Ends of the ways down the middle and beside the piers as drawn. */
  seats: number; wheels: number; wanted: number; ledge: number; standing: number; stalls: number; clergy: number
  /** Those in the nave, the aisles and the arms, who sing with the organ; and everyone. */
  people: number; all: number
  sees: number; furthest: number
  /** Seats given up for the labyrinth. */
  maze: number
  sedilia: { x: number; z: number; /** Whether there is room. */ fits: boolean }; throne: { x: number; z: number; fits: boolean }
}

/** Wheelchair places for so many seats, by the table of the 2010 ADA Standards, 221.2.1.1. */
export const wheelsFor = (n: number) => (n < 4 ? 0 : n <= 25 ? 1 : n <= 50 ? 2 : n <= 150 ? 4 : n <= 300 ? 5 : n <= 500 ? 6 : n <= 5000 ? 6 + Math.ceil((n - 500) / 150) : 36 + Math.ceil((n - 5000) / 200))

type Round = [x: number, z: number, r: number]
type Square = { x0: number; x1: number; z0: number; z1: number }
const clearOf = (rounds: Round[], squares: Square[], x0: number, x1: number, z0: number, z1: number) =>
  rounds.every(([x, z, r]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) >= r) && squares.every(s => x1 <= s.x0 || x0 >= s.x1 || z1 <= s.z0 || z0 >= s.z1)

/** Whether the altar can be seen from a place on the floor, past the piers, the stone screen and the backs of the stalls. Heads are not counted. */
export function sightOf(d: BayDesign, l: Plan) {
  const g = l.g, zA = altarOf(l, d), zS = -g.a - 0.1, gap = ((g.a - g.D * 0.45) / 7) * 0.78, screened = d.choirScreen === 'screen', stalls = stallsOf(d, l), round = piers(d, l)
  return (x: number, z: number) => {
    const at = (w: number) => x + ((0 - x) * (w - z)) / (zA - z), dx = -x, dz = zA - z, long = Math.hypot(dx, dz)
    if (screened && z > zS && Math.abs(at(zS)) > gap) return false
    if (stalls && Math.abs(x) > stalls.back) { const t = (Math.abs(x) - stalls.back) / Math.abs(x), w = z + dz * t; if (w < -stalls.from && w > -stalls.to) return false }
    return round.every(([px, pz, r]) => { const t = ((px - x) * dx + (pz - z) * dz) / (long * long); return t <= 0 || t >= 1 || Math.hypot(x + dx * t - px, z + dz * t - pz) > r * 0.9 })
  }
}
export const altarOf = (l: Plan, d: BayDesign) => platformOf(d, l.east, l.g.a).z

/** The doors through which people leave, with the clear width of each. */
export function doorsOf(d: BayDesign, l: Plan): Door[] {
  const g = l.g, W = ends(d, l, 'west').mouth, T = ends(d, l, 'transept').mouth, out: Door[] = [], great = 2 * W * 0.56, xo = g.a + g.tw / 2, side = Math.min((g.outer + 0.55 - xo) / 2 - 0.775, W * 0.72)
  // A post stands in the middle of a great door and makes two of it.
  out.push({ name: 'Great west door', wide: great > 2.2 ? great - 0.52 : great })
  if (side > 0.5) out.push({ name: 'South-west door', wide: 2 * side * 0.56 }, { name: 'North-west door', wide: 2 * side * 0.56 })
  out.push({ name: 'South door', wide: 2 * T * 0.56 }, { name: 'North door', wide: 2 * T * 0.56 })
  return out
}

interface Band { id: string; letter: string; name: string; /** Across, from the way outwards, and along, from the altar outwards. */ u: [number, number]; v: [number, number]; cuts: number[]; /** Turns across and along into x and z. */ at: (u: number, v: number) => [number, number]; turn: number; ways: 1 | 2 }

function bands(s: SeatingDesign, l: Plan, d: BayDesign): Band[] {
  const g = l.g, R = g.D * 0.75, half = s.middle / 2, out: Band[] = [], both = [1, -1] as const, edge = g.a - R - s.side, letter = (k: number) => (k > 0 ? 'a' : 'b')
  const last = l.nave > 2 ? l.west - g.L - 1 : l.west - 4, start = g.a + 2.2, cuts = (from: number, to: number) => { const c: number[] = []; for (let i = s.cross - 1; ; i += s.cross) { const v = l.corner + (i + 0.5) * g.L; if (v + ACROSS / 2 + 3 > to) return c; if (v - ACROSS / 2 - 3 > from) c.push(v) } }
  const straight = (u: number, v: number): [number, number] => [u, v], faces = g.outer - g.outerWall / 2, ledge = s.ledge === 'yes' ? LEDGE.deep : 0, sides = s.side >= 0.76 ? 2 : 1
  if (s.crossing === 'yes') { const first = Math.max(-g.a, l.crypt?.kind === 'hall' ? l.crypt.start : -g.a) + BEFORE, wide = g.a - R * d.crossingPier - s.side; for (const k of both) out.push({ id: 'cross', letter: letter(k), name: `Crossing, ${k > 0 ? 'south' : 'north'}`, u: [k * half, k * wide], v: [first, start - ACROSS], cuts: [], at: straight, turn: 0, ways: sides }) }
  for (const k of both) out.push({ id: 'nave', letter: letter(k), name: `Nave, ${k > 0 ? 'south' : 'north'}`, u: [k * half, k * edge], v: [start, last], cuts: cuts(start, last), at: straight, turn: 0, ways: sides })
  if (s.aisles === 'yes') for (const k of both) out.push({ id: 'aisle', letter: letter(k), name: `${k > 0 ? 'South' : 'North'} aisle`, u: [k * (g.a + R + s.side), k * (faces - ledge - Math.max(0.95, s.side))], v: [l.corner + 0.6, last], cuts: cuts(start, last), at: straight, turn: 0, ways: sides })
  // In the arms the people turn towards the crossing.
  if (s.arms === 'yes' && l.transept > 0) for (const arm of both) for (const k of both) out.push({ id: arm > 0 ? 'south' : 'north', letter: letter(k), name: `${arm > 0 ? 'South' : 'North'} arm, ${k > 0 ? 'west' : 'east'}`, u: [k * half, k * edge], v: [l.corner, l.south - 3.5], cuts: cuts(l.corner, l.south - 3.5), at: (u, v) => [arm * v, u], turn: (arm * Math.PI) / 2, ways: sides })
  return out.filter(b => Math.abs(b.u[1]) - Math.abs(b.u[0]) > 1.2 && b.v[1] - b.v[0] > 2)
}

/** Sets every place out on the floor and counts them. */
export function seat(s: SeatingDesign, d: BayDesign, l: Plan): Seats {
  const r = place(s, d, l), lab = labyrinthAt(d, l)
  if (lab.r && s.maze === 'clear' && r.blocks.some(b => b.id.startsWith(lab.maze.place === 'nave' ? 'nave' : 'cross') && b.rows.length)) r.maze = Math.max(0, place({ ...s, maze: 'covered' }, d, l).seats - r.seats)
  return r
}
function place(s: SeatingDesign, d: BayDesign, l: Plan): Seats {
  const g = l.g, sees = sightOf(d, l), zA = altarOf(l, d), lab = labyrinthAt(d, l), spots = greatSpots(d, l), wells: Square[] = (l.crypt?.wells ?? []).map(w => ({ x0: w.x0 - 0.9, x1: w.x1 + 0.9, z0: w.z0 - 0.9, z1: w.z1 + 0.9 }))
  // The labyrinth is kept clear out to its corners.
  const kept = lab.r > 0 && s.maze === 'clear', reach = lab.r + 0.6; if (kept && lab.maze.outline === 'square') wells.push({ x0: -reach, x1: reach, z0: lab.z - reach, z1: lab.z + reach })
  const rounds: Round[] = [...piers(d, l).map(([x, z, r]): Round => [x, z, r + 0.4]), ...spots.map((p): Round => [p.x, p.z, p.form === 'altar' ? 2.4 : 1.5]), ...(kept && lab.maze.outline !== 'square' ? [[0, lab.z, lab.r * (lab.maze.outline === 'octagon' ? 1.0824 : 1) + 0.6] as Round] : []), ...(l.nave > 3 ? [[g.a * 0.52, l.west - g.L * 0.62, 2.2] as Round] : [])]
  const seatAt = (x: number, z: number): Seat => ({ x, z, sees: sees(x, z), far: Math.hypot(x, z - zA) }), blocks: Block[] = []
  for (const b of bands(s, l, d)) {
    const stops = [b.v[0], ...b.cuts.flatMap(c => [c - ACROSS / 2, c + ACROSS / 2]), b.v[1]], k = Math.sign(b.u[1]), wide = Math.abs(b.u[1] - b.u[0])
    for (let i = 0; i < stops.length; i += 2) {
      const id = `${b.id}-${b.letter}${i / 2 + 1}`, kind = s.alone[id] ?? s.people, v0 = stops[i], v1 = stops[i + 1], [x0, z0] = b.at(b.u[0], v0), [x1, z1] = b.at(b.u[1], v1)
      const block: Block = { id, name: stops.length > 2 ? `${b.name}, ${i / 2 + 1}` : b.name, kind, box: [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)], rows: [], wheels: [], standing: 0 }
      const free = (u0: number, u1: number, w0: number, w1: number) => { const [p, q] = b.at(u0, w0), [e, f] = b.at(u1, w1); return clearOf(rounds, wells, Math.min(p, e), Math.max(p, e), Math.min(q, f), Math.max(q, f)) }
      if (kind === 'open') {
        const t = 0.5, n = Math.floor(wide / t), m = Math.floor((v1 - v0) / t); let on = 0
        for (let a = 0; a < n; a++) for (let c = 0; c < m; c++) if (free(b.u[0] + k * a * t, b.u[0] + k * (a + 1) * t, v0 + c * t, v0 + (c + 1) * t)) on++
        block.standing = Math.floor((on * ((wide / n) * ((v1 - v0) / m))) / STAND)
      } else if (kind !== 'clear') {
        // The ends of a bench take a little of its room.
        const n = Math.floor((wide - 0.1) / s.each), least = kind === 'benches' ? 3 : 2
        for (let w = v0 + WHEEL.deep; w <= v1 + 1e-6; w += s.pitch) {
          const ok = Array.from({ length: n }, (_, j) => free(b.u[0] + k * (0.05 + j * s.each), b.u[0] + k * (0.05 + (j + 1) * s.each), w - DEEP - 0.25, w))
          for (let j = 0; j < n; j++) {
            if (!ok[j]) continue
            let e = j; while (e < n && ok[e]) e++
            if (e - j >= least) {
              const mid = b.u[0] + k * (0.05 + ((j + e) / 2) * s.each), [x, z] = b.at(mid, w)
              block.rows.push({ x, z, turn: b.turn, count: e - j, kind, open: j > 0 || e < n ? 2 : b.ways, seats: Array.from({ length: e - j }, (_, q) => seatAt(...b.at(b.u[0] + k * (0.05 + (j + q + 0.5) * s.each), w - DEEP / 2))) })
            }
            j = e
          }
        }
      }
      blocks.push(block)
    }
  }
  const sitting = () => blocks.reduce((t, b) => t + b.rows.reduce((n, r) => n + r.count, 0), 0), wanted = s.wheels ?? wheelsFor(sitting())
  // A wheelchair takes the end of a front row, by the way, with whoever came along on the seat beside it.
  const give = Math.ceil(WHEEL.wide / s.each), fronts = blocks.filter(b => b.rows.length).sort((a, b) => near(a, zA) - near(b, zA)); let given = 0
  for (let turn = 0; turn < 3 && given < wanted; turn++) for (const b of fronts) {
    if (given >= wanted) break
    const row = b.rows[0]; if (row.count - give < 3) continue
    // The end by the middle way first, then the other, then the middle way again.
    const last = turn === 1, gone = last ? row.seats.splice(-give) : row.seats.splice(0, give), x = mean(gone.map(q => q.x)), z = mean(gone.map(q => q.z))
    row.count -= give; row.x = mean(row.seats.map(q => q.x)) + (row.turn ? row.x - mean([...gone, ...row.seats].map(q => q.x)) : 0); row.z = mean(row.seats.map(q => q.z)) + (row.turn ? 0 : row.z - mean([...gone, ...row.seats].map(q => q.z)))
    b.wheels.push({ ...seatAt(x, z), wheel: true }); given++
  }
  const ledges: Ledge[] = []
  if (s.ledge === 'yes') { const face = g.outer - g.outerWall / 2, long = g.L - 1.9; if (long > 1.5) for (let i = 0; i < l.nave - 1; i++) for (const k of [1, -1]) { const z = l.corner + (i + 0.5) * g.L; if (!opensAt(l, z) && !spots.some(p => Math.hypot(p.x - k * face, p.z - z) < long / 2 + 1) && clearOf([], wells, k > 0 ? face - 1 : -face, k > 0 ? face : 1 - face, z - long / 2, z + long / 2)) ledges.push({ x: k * face, z, turn: k > 0 ? 0 : Math.PI, long, places: Math.floor(long / LEDGE.each) }) } }
  const all = blocks.flatMap(b => [...b.rows.flatMap(r => r.seats), ...b.wheels]), seats = sitting(), ledge = ledges.reduce((t, q) => t + q.places, 0), standing = blocks.reduce((t, b) => t + b.standing, 0), stalls = stallsOf(d, l)?.places ?? 0
  const zc = -(l.corner + (l.choir - 0.5) * g.L), xc = g.a - 0.35, room = (k: number, half: number) => l.choir > 0 && g.L - 2 * g.D * 0.75 > half * 2 && clearOf([], (l.crypt?.wells ?? []), k > 0 ? xc - 1.7 : -xc, k > 0 ? xc : 1.7 - xc, zc - half, zc + half)
  const sedilia = { x: xc, z: zc, fits: room(1, 1.35) }, throne = { x: -xc, z: zc, fits: room(-1, 1) }, clergy = (s.sedilia === 'yes' && sedilia.fits ? 3 : 0) + (s.throne === 'yes' && throne.fits ? 1 : 0), people = seats + given + ledge + standing
  return { blocks, ledges, doors: doorsOf(d, l), seats, wheels: given, wanted, ledge, standing, stalls, clergy, people, all: people + stalls + clergy, sees: all.filter(q => q.sees).length, furthest: all.reduce((m, q) => Math.max(m, q.far), 0), maze: 0, sedilia, throne }
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const near = (b: Block, zA: number) => Math.hypot((b.box[0] + b.box[2]) / 2, b.box[1] - zA)
