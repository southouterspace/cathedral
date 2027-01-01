import type { P2 } from '../build/mesh'
import type { Stretch } from '../heights/walk'
import type { BayDesign, Dims } from '../model/params'

export type CryptKind = 'none' | 'shrine' | 'hall' | 'ring'
/** A flight down into the ground, open above. It falls from z1, where its first step is, towards the east. */
export interface Well { x0: number; x1: number; z0: number; z1: number }
/** Stone that no walker passes, between two corners on the plan. */
export type Bulk = [x0: number, x1: number, z0: number, z1: number]
export interface Crypt {
  kind: 'shrine' | 'hall' | 'ring'
  /** How far the choir stands above the nave, and by how many steps. */
  raise: number; count: number
  /** Level of the floor below, and of the crowns of its vaults. */
  floor: number; crown: number
  /** Inner half width, and where the room begins in the west and ends in the east. */
  half: number; west: number; east: number
  wells: Well[]; /** Steps in each flight down. */ down: number
  /** The front of the raised choir, where its steps begin, and half their width. */
  front: number; start: number; side: number
  /** Vaults across, and bays from the front to the apse, and their size. */
  aisles: number; bays: number; wide: number; long: number
  columns: P2[]; r: number
  /** Where the altar stands below. */
  altar: number
  /** Where someone set down in it stands. */
  enter: P2
  ring?: Ring
  ways: Stretch[]; blocks: Bulk[]
}

/** Two galleries under the aisles, joined by a bend under the walk round the altar, with chapels opening off the bend. */
export interface Ring {
  /** Inner and outer faces of the gallery, measured from the axis, or from the middle of the bend. */
  ri: number; ro: number
  /** Where the round vaults of the galleries spring, and the vaulted cells in each gallery and in the bend. */
  spring: number; straight: number; bend: number
  chapels: Den[]
}
/** A chapel off the bend: which way it lies, half its width, and the length of its walls before the round end. */
export interface Den { a: number; half: number; long: number; /** From the middle of the bend to the wall it opens in. */ mouth: number; floor: number }

type Lay = { ring: number; open: number; half: number; sides: number; nave: number; west: number; g: Dims; corner: number; choir: number; east: number; apothem: number }
export const RISE = 0.17
const STEPS = 12, DUG = 2.1, SLAB = 0.5, EDGE = 0.3, GOING = 0.3
/** The stone between the crypt and the axis of the piers over it. */
const FOOT = 1.25

/** The room under the choir, or why there is none. Everything the builder and the walker need to know of it is settled here. */
export function layCrypt(d: BayDesign, l: Lay): Crypt | string | null {
  const kind = d.chapels?.crypt ?? 'none'; if (kind === 'none') return null
  return kind === 'hall' ? hall(d, l) : kind === 'ring' ? ring(d, l) : shrine(d, l)
}
export const cryptOf = (d: BayDesign, l: Lay): Crypt | null => { const c = layCrypt(d, l); return typeof c === 'object' ? c : null }

const strip = (a: [number, number, number], b: [number, number, number], w: number, dark = true): Stretch => ({ k: 'strip', a, b, w, dark })
/** The way down a flight, from the church floor to the foot of its steps. */
const down = (w: Well, floor: number): Stretch[] => { const x = (w.x0 + w.x1) / 2, wide = (w.x1 - w.x0) / 2 - 0.25; return [strip([x, 0, w.z1 + 0.5], [x, 0, w.z1], wide, false), strip([x, 0, w.z1], [x, floor, w.z0], wide)] }

function hall(d: BayDesign, l: Lay): Crypt | string {
  const { g, corner, east } = l, half = g.a - FOOT, r = (d.chapels?.column ?? 0.36) / 2, clear = g.a - g.D * 0.75 - 0.15, start = -(g.a + 1.2), going = Math.min(0.38, (corner - g.D * 0.75 - 0.2 + start) / STEPS)
  if (l.choir < 2) return 'A crypt with columns needs a choir of at least two bays above it.'
  const raise = STEPS * RISE, floor = -DUG, crown = raise - SLAB, front = start - STEPS * going, well = 1.4, side = Math.min(3.8, Math.min(half - 0.05, clear - EDGE) - well - EDGE)
  if (going < 0.27 || side < 1.4) return 'The choir is too narrow, or its first bay too short, for steps up to it with a stair down on either hand.'
  const west = front - 0.45, aisles = Math.max(3, 2 * Math.round((half * 2) / 2.6 / 2 - 0.5) + 1), wide = (half * 2) / aisles, bays = Math.max(1, Math.round((east + west) / 2.55)), long = (east + west) / bays
  const wells = [1, -1].map(k => { const a = k * (side + EDGE), b = k * (side + EDGE + well); return { x0: Math.min(a, b), x1: Math.max(a, b), z0: front, z1: start } })
  const columns: P2[] = []
  for (let j = 1; j * long < east + west + half; j++) for (let i = 1; i < aisles; i++) {
    const x = -half + i * wide, z = west - j * long, past = -east - z
    if (past < 0.01 || Math.hypot(x, past) < half - 0.75) columns.push([x, z])
  }
  const altar = -east - half + 1.15, ways: Stretch[] = wells.flatMap(w => [...down(w, floor), strip([(w.x0 + w.x1) / 2, floor, front], [(w.x0 + w.x1) / 2, floor, west - 0.9], well / 2 - 0.25)])
  // Along every aisle and across every bay, between the columns.
  const w = wide / 2 - r - 0.26, reach = half - 0.36
  for (let i = 0; i < aisles; i++) { const x = -half + (i + 0.5) * wide, edge = Math.abs(x) + w, end = i === (aisles - 1) / 2 ? altar + 0.85 : -east - Math.sqrt(Math.max(0, reach ** 2 - edge ** 2)); ways.push(strip([x, floor, west - 0.35], [x, floor, end], w)) }
  for (let j = 0; ; j++) {
    const z = west - (j + 0.5) * long, q = long / 2 - r - 0.26, past = Math.max(0, -east - z + q), x = Math.sqrt(Math.max(0, reach ** 2 - past ** 2)); if (z - q < altar + 0.7 || x < 1) break
    ways.push(strip([-x, floor, z], [x, floor, z], q))
  }
  const cheek = (x: number): Bulk[] => [1, -1].map(k => [Math.min(k * x, k * (x + EDGE)), Math.max(k * x, k * (x + EDGE)), front, start])
  // The parapet at the front of the choir, from the steps out to the piers.
  const rim = [1, -1].map((k): Bulk => [Math.min(k * side, k * g.a), Math.max(k * side, k * g.a), front, front + 0.24])
  return { kind: 'hall', raise, count: STEPS, floor, crown, half, west, east: -east - half, wells, down: Math.round(DUG / 0.175), front, start, side, aisles, bays, wide, long, columns, r, altar, enter: [0, west - 0.6], ways, blocks: [...rim, ...cheek(side), ...cheek(side + EDGE + well)] }
}

/** How thick the wall is between a gallery and the chapels off it. */
export const THROAT = 0.4
function ring(d: BayDesign, l: Lay): Crypt | string {
  const { g, east } = l, E = -east, ri = g.a + g.D * 0.75 + 0.3, ro = l.ring - 1, h = (ro - ri) / 2, mid = (ri + ro) / 2
  if (h < 1.3) return 'The aisles are too narrow for a gallery under them.'
  const crown = -0.45, floor = crown - Math.min(3.3, 1.35 + h * 0.8), spring = floor + 1.35, down1 = Math.round(-floor / 0.178), run = down1 * 0.29, whole = d.chapels!.gallery === 'whole' && l.nave > 2
  // The stairs start beside the transept, or in the second bay of the nave where the galleries run the length of the church.
  const z1 = whole ? l.west - g.L * 1.25 : -(g.a + 0.9), z0 = z1 - run, west = z0 - 0.45, well = 1.4, T = 0.2
  if (west - E < 2.5) return 'The choir is too short for stairs down to galleries under its aisles.'
  const wells = [1, -1].map(k => { const a = k * (ri + T), b = k * (ri + T + well); return { x0: Math.min(a, b), x1: Math.max(a, b), z0, z1 } })
  // One vault, or three, to each side of the apse, so that a vault opens squarely into every chapel.
  const straight = Math.max(1, Math.round((west - E) / (2 * h))), bend = l.sides * ((Math.PI * mid) / (2 * h) / l.sides > 2 ? 3 : 1)
  // Three chapels, as Fulbert built: one on the axis, and one to either side with a side of the apse left between.
  const half = Math.min(1.7, l.open - 0.5), out = Math.sqrt(ro ** 2 - (half + 0.35) ** 2), axis = (l.sides - 1) / 2, chapels: Den[] = Array.from({ length: l.sides }, (_, i) => i).filter(i => Math.abs(i - axis) < 0.1 || (Math.abs(Math.abs(i - axis) - 2) < 0.1 && l.sides > 4) || (axis % 1 !== 0 && Math.abs(i - axis) < 1)).map(i => ({ a: (2 * i + 1) * l.half, half, long: 3, mouth: out, floor: floor + 0.15 }))
  const ways: Stretch[] = [], w = h - 0.4, n = 36
  for (const q of wells) { const k = Math.sign(q.x0), x = (q.x0 + q.x1) / 2; ways.push(...down(q, floor), strip([x, floor, z0], [x, floor, west - 0.9], well / 2 - 0.25), strip([k * mid, floor, west - 0.4], [k * mid, floor, E], w)) }
  const at = (a: number, r: number, y = floor): [number, number, number] => [Math.cos(a) * r, y, E - Math.sin(a) * r]
  // Short lengths round the bend, each lapping over the next so that no gap opens between them on the outer side.
  for (let i = 0; i < n; i++) ways.push(strip(at(((i - 0.4) / n) * Math.PI, mid), at(((i + 1.4) / n) * Math.PI, mid), w))
  for (const c of chapels) ways.push(strip(at(c.a, ro - 0.8), at(c.a, c.mouth + 0.1), half - 0.4), strip(at(c.a, c.mouth, c.floor), at(c.a, c.mouth + THROAT + c.long + half * 0.3 - 0.75, c.floor), half - 0.35))
  const blocks = wells.flatMap((q): Bulk[] => [[q.x0 - T, q.x0, z0, z1], [q.x1, q.x1 + T, z0, z1], [q.x0 - T, q.x1 + T, z0 - T, z0]])
  return { kind: 'ring', raise: 0, count: 0, floor, crown, half: h, west, east: E - ro, wells, down: down1, front: z0, start: z1, side: ri, aisles: 1, bays: straight * 2 + bend, wide: 2 * h, long: 2 * h, columns: [], r: 0.1, altar: E - out - THROAT - 3 - half * 0.3, enter: [(wells[0].x0 + wells[0].x1) / 2, west - 0.6], ring: { ri, ro, spring, straight, bend, chapels }, ways, blocks }
}

function shrine(d: BayDesign, l: Lay): Crypt | string {
  const { g, corner, east } = l, n = Math.max(0, Math.round(d.altarSteps)), zA = -east + g.a * 0.12, inner = Math.min(3.1, g.a * 0.42) + Math.max(0, n - 1) * 0.42 + 0.35, well = 0.95, T = 0.2
  const floor = -2.7, steps = 15, run = steps * GOING, z0 = zA + 1.1, z1 = z0 + run, half = 1.6, stalls = d.stalls === 'yes' && l.choir > 1 ? -(corner + (l.choir - 1) * g.L - 0.4) - 0.5 : -(g.a + 1.5)
  if (inner + T + well + T > g.a - g.D * 0.75) return 'The choir is too narrow for stairs on both sides of the altar steps.'
  if (z1 > stalls) return 'The choir is too short for stairs down beside the altar.'
  const wells = [1, -1].map(k => { const a = k * (inner + T), b = k * (inner + T + well); return { x0: Math.min(a, b), x1: Math.max(a, b), z0, z1 } }), altar = zA - half + 0.5
  const ways: Stretch[] = wells.flatMap(w => { const x = (w.x0 + w.x1) / 2; return [...down(w, floor), strip([x, floor, z0], [x, floor, zA - 0.2], well / 2 - 0.25), strip([x, floor, zA], [0, floor, zA], 0.24)] })
  ways.push(strip([0, floor, zA + half - 0.35], [0, floor, altar + 0.8], half - 0.35))
  const blocks = wells.flatMap((w): Bulk[] => [[w.x0 - T, w.x0, z0, z1], [w.x1, w.x1 + T, z0, z1], [w.x0 - T, w.x1 + T, z0 - T, z0]])
  return { kind: 'shrine', raise: 0, count: 0, floor, crown: -0.4, half, west: zA + half, east: zA - half, wells, down: steps, front: zA + half, start: z1, side: inner, aisles: 1, bays: 1, wide: 2 * half, long: 2 * half, columns: [], r: 0.11, altar, enter: [0, zA + half - 0.5], ways, blocks }
}

/** Where the ground is dug away, as an outline on the plan. */
export function pits(c: Crypt, l: Lay): P2[][] {
  if (c.kind === 'ring') return c.wells.map(w => [[w.x0 - 0.1, w.z1], [w.x1 + 0.1, w.z1], [w.x1 + 0.1, w.z0 - 0.1], [w.x0 - 0.1, w.z0 - 0.1]])
  if (c.kind === 'shrine') { const x = c.wells[0].x1 + 0.2; return [[[-x, c.start], [x, c.start], [x, c.east - 0.3], [-x, c.east - 0.3]]] }
  const R = l.apothem, n = 24
  return [[[-R, c.start], [R, c.start], ...Array.from({ length: n + 1 }, (_, i): P2 => { const a = (i / n) * Math.PI; return [Math.cos(a) * R, -l.east - Math.sin(a) * R] })]]
}
/** What goes down when its vaults give way, as an outline on the plan: the room itself, and the floor over it. Its walls are left standing. */
export function sunk(c: Crypt, l: Lay): P2[] {
  const n = 24, e = 0.05, bow = (r: number, back = false) => Array.from({ length: n + 1 }, (_, i): P2 => { const a = ((back ? n - i : i) / n) * Math.PI; return [Math.cos(a) * r, -l.east - Math.sin(a) * r] })
  if (c.ring) { const ro = c.ring.ro - e, ri = c.ring.ri + e; return [[ro, c.west - e], ...bow(ro), [-ro, c.west - e], [-ri, c.west - e], ...bow(ri, true), [ri, c.west - e]] }
  const h = c.half - e
  return c.kind === 'hall' ? [[h, c.west - e], ...bow(h), [-h, c.west - e]] : [[h, c.west - e], [h, c.east + e], [-h, c.east + e], [-h, c.west - e]]
}
/** Whether a spot lies within an outline. */
export const within = (o: P2[], x: number, z: number) => { let on = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const [a, b] = o[i], [c, d] = o[j]; if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) on = !on } return on }
/** Whether a spot on the plan belongs to the raised choir or the steps up to it. */
export function onChoir(l: Lay & { crypt: Crypt | null }, x: number, z: number) {
  const c = l.crypt; if (!c || c.kind !== 'hall' || z > c.start) return false
  if (z > c.front) return Math.abs(x) < c.side + 0.05
  return z > -l.east ? Math.abs(x) < l.g.a : Math.hypot(x, z + l.east) < l.apothem
}
