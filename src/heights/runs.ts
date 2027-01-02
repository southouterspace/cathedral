import * as THREE from 'three'
import { parapet, type Yard } from '../build/front'
import type { MeshBuilder, Vec3 } from '../build/mesh'
import type { Plan } from '../model/plan'
import { hollow } from '../dome/hollow'
import { beam, face } from './cut'
import { ways, type Ways } from './plan'

/**
 * One length of outer wall. It is built in a space of its own: x is the way out from the middle line, and s runs along the wall
 * between `lo` and `hi`, which change with x where two walls meet at an angle.
 */
export interface Run { name: string; turn: number; ox: number; oz: number; lo: (x: number) => number; hi: (x: number) => number; /** Added to x: the sides of the apse stand nearer than the walls of the choir. */ shift: number; /** Which end of s is the crossing, for the arms. */ inner: 1 | -1 | 0; /** Where the roof ends, which may lie beyond the walks. */ far: number }

const H = Math.PI / 2
export function runs(l: Plan): Run[] {
  const g = l.g, xo = g.a + g.tw / 2, /** The buttresses of the towers close the ways that come along the nave. */ tower = l.west + l.front - 2 * l.towerHalf - 1.4, out: Run[] = []
  // From the crossing outwards an arm runs along +s on one of its sides and along -s on the other.
  const arm = (name: string, turn: number, along: 1 | -1, end: number, far = end) => out.push({ name, turn, ox: 0, oz: 0, shift: 0, inner: along, far: along * far, lo: x => (along > 0 ? x : -end), hi: x => (along > 0 ? end : -x) })
  arm('nave south', 0, 1, tower, l.west); arm('nave north', Math.PI, -1, tower, l.west)
  arm('choir south', 0, -1, l.east); arm('choir north', Math.PI, 1, l.east)
  arm('south arm west', -H, -1, l.south); arm('south arm east', H, 1, l.south)
  arm('north arm west', -H, 1, l.south); arm('north arm east', H, -1, l.south)
  const shift = l.apothem + g.tw / 2 - xo, tan = Math.tan(l.half)
  for (let i = 0; i < l.sides; i++) out.push({ name: `apse ${i + 1}`, turn: (i * 2 + 1) * l.half, ox: 0, oz: -l.east, shift, inner: 0, far: 0, lo: x => -(x + shift) * tan, hi: x => (x + shift) * tan })
  return out
}
/** From a run's own space to the church's. */
export const world = (r: Run, x: number, y: number, s: number): Vec3 => { const c = Math.cos(r.turn), n = Math.sin(r.turn), q = x + r.shift; return [r.ox + q * c + s * n, y, r.oz - q * n + s * c] }

/** Stone between two distances from the middle, mitred where walls meet. */
function strip(b: MeshBuilder, r: Run, x0: number, x1: number, y0: number, y1: number, ends = true) {
  const a = r.lo(x0), c = r.hi(x0), d = r.lo(x1), e = r.hi(x1)
  face(b, [[x0, y1, a], [x1, y1, d], [x1, y1, e], [x0, y1, c]], [0, 1, 0]); face(b, [[x0, y0, a], [x1, y0, d], [x1, y0, e], [x0, y0, c]], [0, -1, 0])
  face(b, [[x1, y0, d], [x1, y0, e], [x1, y1, e], [x1, y1, d]], [1, 0, 0]); face(b, [[x0, y0, a], [x0, y0, c], [x0, y1, c], [x0, y1, a]], [-1, 0, 0])
  if (ends) { face(b, [[x0, y0, a], [x1, y0, d], [x1, y1, d], [x0, y1, a]], [0, 0, -1]); face(b, [[x0, y0, c], [x1, y0, e], [x1, y1, e], [x0, y1, c]], [0, 0, 1]) }
}

/** Every way along the walls, and the great roof with the timbers and boards beneath it. */
export function highWays(y: Yard) {
  const { d, l, p, coarse } = y, w = ways(d, l), g = l.g, all = runs(l)
  for (const r of all) p.from(new THREE.Matrix4().makeRotationY(r.turn).setPosition(r.ox + r.shift * Math.cos(r.turn), 0, r.oz - r.shift * Math.sin(r.turn)), () => {
    const cut = p.get('wall', 'dressed'), wall = p.get('wall', 'wall'), lead = p.get('roof', 'lead')
    if (w.ledge && !coarse) {
      const { c0, c1, y } = w.ledge
      strip(cut, r, c0, c1, y - 0.22, y); strip(cut, r, c0, c0 + 0.5, y - 0.42, y - 0.22)
      const from = r.lo(c1), to = r.hi(c1), n = Math.max(1, Math.round((to - from) / 1.1))
      for (let i = 0; i < n; i++) { const s = from + ((i + 0.5) * (to - from)) / n; cut.frustum([c0 + 0.22, s], [0.22, 0.12], y - 0.75, [0.42, 0.12], y - 0.22, [c0 + 0.42, s]) }
      { const k = r.inner && w.bay > c1 ? w.bay - 0.18 : -1e9; parapet(cut, c1 - 0.18, c1, r.inner > 0 ? Math.max(k, r.lo(c1 - 0.18)) : r.lo(c1 - 0.18), r.inner < 0 ? Math.min(-k, r.hi(c1 - 0.18)) : r.hi(c1 - 0.18), y) }
    }
    if (w.gutter) {
      const { c0, c1, y } = w.gutter
      if (coarse) wall.box([c1, g.wallTop, r.lo(c1)], [c1 + 0.24, y + 1.1, r.hi(c1)])
      else {
        face(lead, [[c0 - 0.1, y, r.lo(c0 - 0.1)], [c1, y, r.lo(c1)], [c1, y, r.hi(c1)], [c0 - 0.1, y, r.hi(c0 - 0.1)]], [0, 1, 0])
        if (c1 + 0.24 > w.xo) strip(cut, r, w.xo - 0.05, c1 + 0.3, g.wallTop - 0.28, g.wallTop + 0.02)
        parapet(cut, c1, c1 + 0.24, r.lo(c1), r.hi(c1), g.wallTop)
      }
    }
    roofOf(y, w, r, lead)
    // The passage behind the triforium is closed at the crossing and before the apse.
    if (w.tri && r.inner && !coarse) {
      const { c0, c1, y: f, head } = w.tri, near = r.inner * (w.turn - 0.53), b = p.get('triforium', 'wall')
      face(b, [[c0 - 0.3, f, near], [c1, f, near], [c1, head, near], [c0 - 0.3, head, near]], [0, 0, r.inner])
      if (r.name.startsWith('choir')) { const end = r.inner * l.east; face(b, [[c0 - 0.3, f, end], [c1, f, end], [c1, head, end], [c0 - 0.3, head, end]], [0, 0, -r.inner]) }
    }
  })
  // Under a dome the roofs stop against its square foot, and no timber crosses the open space within.
  const open = () => { if (l.dome) for (const { b } of p.map.values()) hollow(b, l.dome.S - 0.3, g.wallTop - 0.3) }
  if (coarse) return open()
  if (w.tri) corners(y, w)
  if (w.ledge && w.bay > w.ledge.c1) for (const i of [0, 1, 2, 3]) p.from(new THREE.Matrix4().makeRotationY(i * H), () => {
    // A little platform carries the ledge round the crossing pier.
    const b = p.get('wall', 'dressed'), { c0, c1, y } = w.ledge!, k = w.bay; b.box([c0, y - 0.6, c0], [k, y, k]); parapet(b, k - 0.18, k, c1 - 0.18, k, y); b.box([c1 - 0.18, y, k - 0.18], [k, y + 1.12, k])
  })
  timbers(y, w); open()
}

/** One slope of the great roof, from its eaves to the ridge, with its boards seen from within. */
function roofOf({ d, l, p, coarse }: Yard, w: Ways, r: Run, lead: MeshBuilder) {
  const { e, eaves, top, under } = w.roof, base = r.shift, arm = r.inner !== 0
  // At the crossing two roofs meet in a valley. Over the apse each slope draws in to a point.
  const at = (x: number, end: 1 | -1) => (arm ? (r.inner === end ? r.far : r.inner * (x + 0)) : end * (x + base) * Math.tan(l.half)), Y = (x: number) => eaves + ((e - x) / (e + base * (arm ? 0 : 1))) * (top - eaves), peak = arm ? 0 : -base
  const plate = (x0: number, x1: number, a0: number, a1: number, b0: number, b1: number) => {
    // a: the lower edge, b: the upper one.
    face(lead, [[x0, Y(x0), a0], [x0, Y(x0), a1], [x1, Y(x1), b1], [x1, Y(x1), b0]], [1, 1, 0])
    // The underside of the lead throws the roof's shadow on the boards beneath it: the sun sees only the backs of things.
    face(lead, [[x0, Y(x0) - 0.06, a0], [x0, Y(x0) - 0.06, a1], [x1, Y(x1) - 0.06, b1], [x1, Y(x1) - 0.06, b0]], [-1, -1, 0])
    if (!coarse) face(p.get('stair', 'timber'), [[x0, Y(x0) - under, a0], [x0, Y(x0) - under, a1], [x1, Y(x1) - under, b1], [x1, Y(x1) - under, b0]], [-1, -1, 0])
  }
  const lo = at(e, -1), hi = at(e, 1), LO = at(peak, -1), HI = at(peak, 1)
  const gap = r.name.startsWith('nave') && w.attic && !coarse && d.heights ? r.inner * (l.west + l.front - l.towerHalf) : null
  if (gap === null) plate(e, peak, lo, hi, LO, HI)
  else {
    // The bridge from the tower comes in through the last bay.
    const a = gap - 0.6, c = gap + 0.6, mid = w.attic!.reach - 0.12
    if (r.inner > 0) { plate(e, peak, lo, a, LO, a); plate(e, peak, c, hi, c, HI) } else { plate(e, peak, lo, a, LO, a); plate(e, peak, c, hi, c, HI) }
    plate(mid, peak, a, c, a, c)
    const side = (s: number, n: 1 | -1) => face(p.get('stair', 'timber'), [[e, Y(e) - under, s], [e, Y(e), s], [mid, Y(mid), s], [mid, Y(mid) - under, s]], [0, 0, n]); side(a, 1); side(c, -1)
  }
  face(lead, [[e, eaves - under, lo], [e, eaves, lo], [e, eaves, hi], [e, eaves - under, hi]], [1, 0, 0])
}

/** Where two passages meet at the crossing their walls lead them out over the vault of the aisle, behind the great pier, and in again. */
function corners({ p, l }: Yard, w: Ways) {
  const g = l.g, y = w.tri!.y, xo = w.xo, aTop = g.arcadeTop + 0.6, rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55), oy = g.outer + 0.7
  for (const i of [0, 1, 2, 3]) p.from(new THREE.Matrix4().makeRotationY(i * H), () => {
    const o = p.get('stair', 'timber'), k = w.turn + 0.52
    o.box([xo, y - 0.08, xo], [k, y, k])
    // The boards of the roof over this corner.
    for (const [b, t] of [[o, 0.2], [p.get('roof', 'lead'), 0.05]] as const) { face(b, [[oy, aTop - t, oy], [xo, rl - t, xo], [xo, rl - t, oy], [xo, rl - t, oy]], [-1, -1, 0]); face(b, [[oy, aTop - t, oy], [oy, rl - t, xo], [xo, rl - t, xo], [xo, rl - t, xo]], [0, -1, -1]) }
    for (const [a, c] of [[k, xo + 0.1], [k, k], [xo + 0.1, k]]) beam(o, [a, y, c], [a, y + 1, c], 0.08)
    beam(o, [k, y + 1, xo], [k, y + 1, k + 0.04], 0.07); beam(o, [xo, y + 1, k], [k + 0.04, y + 1, k], 0.07)
  })
}

/** The oak that carries the great roof: a frame every few paces, lighter rafters between them, and boards to walk on. */
function timbers({ p, l }: Yard, w: Ways) {
  const { e, eaves, top, slope, under } = w.roof, tie = eaves + 0.05, floor = w.attic?.y ?? tie + 0.3, deck = w.deck
  const arms: [turn: number, end: number, name: string][] = [[0, l.west, 'nave'], [Math.PI, l.east, 'choir'], [H, l.south, 'south'], [-H, l.south, 'north']]
  const inside = (x: number) => eaves - under + (e - Math.abs(x)) * slope
  for (const [turn, end, name] of arms) p.from(new THREE.Matrix4().makeRotationY(turn), () => {
    // Here x runs across the arm and z outwards along it.
    const o = p.get('stair', 'timber'), from = e + 0.35, to = end - (name === 'choir' ? 0.2 : name === 'nave' ? 0.45 : 1.3), n = Math.max(1, Math.round((to - from) / 2.7)), bridge = name === 'nave' && w.attic ? l.west + l.front - l.towerHalf : 1e9
    const clear = (z: number) => Math.abs(z - bridge) > 0.85, lean = 0.14 * Math.hypot(1, slope) * 0.5
    const pair = (z: number, thick: number, drop = lean) => { for (const s of [1, -1]) beam(o, [s * (e - 0.12), inside(e - 0.12) - drop, z], [0, inside(0) - drop, z], thick, thick * 1.2) }
    for (let i = 0; i <= n; i++) {
      let z = from + ((to - from) * i) / n; if (!clear(z)) z = bridge + (z < bridge ? -0.9 : 0.9)
      const foot = e - 0.42, post = Math.max(0.95, e * 0.34), low = Math.max(floor + 2.5, eaves + (top - eaves) * 0.4), high = eaves + (top - eaves) * 0.7, half = (yy: number) => Math.max(0.2, e - (yy - eaves + under) / slope - 0.1)
      beam(o, [-foot, tie + 0.15, z], [foot, tie + 0.15, z], 0.24, 0.3); pair(z, 0.2, lean * 1.6)
      if (low < high) beam(o, [-half(low), low, z], [half(low), low, z], 0.2, 0.24); if (high < top - 1) beam(o, [-half(high), high, z], [half(high), high, z], 0.17, 0.2)
      for (const s of [1, -1]) {
        const head = Math.min(inside(post) - 0.2, low); beam(o, [s * post, tie + 0.3, z], [s * post, head, z], 0.2)
        beam(o, [s * post, Math.max(tie + 0.6, head - 1.1), z], [s * Math.max(0.45, post - 1), head, z], 0.13); if (e - post > 1.6) beam(o, [s * post, tie + 1.1, z], [s * (post + 0.95), Math.min(tie + 2.1, inside(post + 0.95) - 0.1), z], 0.13)
      }
      if (w.attic && z > deck) beam(o, [0.57, floor - 0.1, z], [0.57, floor + 1, z], 0.08)
    }
    for (let z = from + 0.45; z < to; z += 0.62) if (clear(z)) pair(z, 0.11)
    if (w.attic) {
      for (let q = 0; q < 3; q++) o.box([-0.55 + q * 0.37, floor - 0.06, deck], [-0.2 + q * 0.37, floor, end - 0.02])
      // A handrail along one side, broken where another way crosses.
      const cross = name === 'nave' ? [[deck, bridge - 0.55], [bridge + 0.55, to]] : [[deck, to]]
      for (const [a, c] of cross) if (c - a > 0.4) for (const [v, thick] of [[1, 0.07], [0.52, 0.05]]) beam(o, [0.57, floor + v, a], [0.57, floor + v, c], thick)
      // From the passages in the gable, boards cross to the middle.
      if (name === 'south' || name === 'north') o.box([-w.attic.reach, floor - 0.06, end - 1.05], [w.attic.reach, floor, end + 0.005])
      if (name === 'nave') o.box([-w.attic.reach - 0.3, floor - 0.06, bridge - 0.45], [w.attic.reach + 0.3, floor, bridge + 0.45])
      if (name === 'choir') { beam(o, [-0.6, floor + 1, end - 0.1], [0.6, floor + 1, end - 0.1], 0.07); beam(o, [-0.57, floor - 0.1, end - 0.1], [-0.57, floor + 1, end - 0.1], 0.08) }
    }
  })
  // Ribs of oak draw in over the apse.
  p.from(new THREE.Matrix4().makeTranslation(0, 0, -l.east), () => { const o = p.get('stair', 'timber'), n = l.sides * 4; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, c = Math.cos(a), s = -Math.sin(a), k = Math.cos(l.half); beam(o, [c * (e - 0.4) * k, inside(e - 0.4) - 0.15, s * (e - 0.4) * k], [0, top - under - 0.2, 0], i % 4 ? 0.11 : 0.18) } })
  if (w.attic && !l.dome) hoist({ p, l } as Yard, w)
}

/** Half the opening over the crossing, through which loads were raised. */
export const HATCH = 0.5
/** The size and place of the great wheel, or null where the roof is too small for one. */
export function wheelOf(l: Plan, w: Ways) {
  if (!w.attic || l.dome) return null
  const R = Math.min(2.25, l.g.a * 0.29), z = -(w.deck + 0.75), x = R + 0.95, y = w.attic.y + 0.22 + R
  return R > 1.7 && w.roof.top - w.roof.under - (Math.min(x + R, -z + 0.6)) * w.roof.slope > y + R ? { R, x, y, z } : null
}
/** The floor round the hatch over the crossing, and the wheel in which men walked to raise stone and timber. */
function hoist({ p, l }: Yard, w: Ways) {
  const o = p.get('stair', 'timber'), y = w.attic!.y, q = w.deck, h = HATCH
  for (const [x0, x1, z0, z1] of [[-q, q, -q, -h], [-q, q, h, q], [-q, -h, -h, h], [h, q, -h, h]]) o.box([x0, y - 0.06, z0], [x1, y, z1])
  for (const s of [1, -1]) { beam(o, [-q - 0.6, y - 0.2, s * (h + 0.14)], [q + 0.6, y - 0.2, s * (h + 0.14)], 0.24, 0.26); beam(o, [s * (h + 0.14), y - 0.46, -q - 0.6], [s * (h + 0.14), y - 0.46, q + 0.6], 0.24, 0.26); beam(o, [s * q, y - 0.2, -q], [s * q, y - 0.2, q], 0.2, 0.26) }
  const r = h + 0.12; for (const a of [1, -1]) { for (const c of [1, -1]) beam(o, [a * r, y, c * r], [a * r, y + 0.95, c * r], 0.08); for (const v of [0.5, 0.95]) { beam(o, [a * r, y + v, -r], [a * r, y + v, r], 0.06); beam(o, [-r, y + v, a * r], [r, y + v, a * r], 0.06) } }
  const c = wheelOf(l, w); if (!c) return
  const n = 24, wide = 0.55, P = (i: number, z: number, k = 1): Vec3 => { const a = (i / n) * Math.PI * 2; return [c.x + Math.cos(a) * c.R * k, c.y + Math.sin(a) * c.R * k, c.z + z] }
  for (let i = 0; i < n; i++) {
    for (const z of [wide, -wide]) beam(o, P(i, z), P(i + 1, z), 0.09, 0.2)
    // Boards to tread on, seen from both sides.
    const a = P(i, -wide), b = P(i + 1, -wide), e = P(i + 1, wide), f = P(i, wide); o.quad(a, b, e, f); o.quad(f, e, b, a)
  }
  // Pairs of arms clasp the axle, as in the wheels that are left.
  for (const z of [wide, -wide]) for (const s of [0.16, -0.16]) { const t = Math.sqrt(c.R * c.R - s * s); beam(o, [c.x - t, c.y + s, c.z + z], [c.x + t, c.y + s, c.z + z], 0.09, 0.11); beam(o, [c.x + s, c.y - t, c.z + z], [c.x + s, c.y + t, c.z + z], 0.09, 0.11) }
  beam(o, [c.x, c.y, c.z - 0.95], [c.x, c.y, 0.55], 0.26)
  for (const z of [c.z - 0.85, c.z + 0.8, 0.45]) { if (z > -0.7 && z < 0.7 && c.y - y < 2.1) continue; for (const s of [1, -1]) beam(o, [c.x + s * 0.75, y - 0.1, z], [c.x + s * 0.1, c.y, z], 0.14) }
  // The rope runs from the axle over a pulley above the hatch.
  const top = c.y + 0.75, rope = p.get('fitting', 'timber'); beam(o, [-1.1, top + 0.22, 0], [1.1, top + 0.22, 0], 0.18, 0.2); for (const s of [1, -1]) beam(o, [s * 1.0, y, 0], [s * 1.0, top + 0.22, 0], 0.15)
  beam(rope, [c.x - 0.12, c.y + 0.05, 0], [0.12, top, 0], 0.035); beam(rope, [0, top, 0], [0, y + 0.55, 0], 0.035); p.from(new THREE.Matrix4().makeRotationX(H).setPosition(c.x, c.y, 0), () => p.get('fitting', 'timber').lathe(Array.from({ length: 19 }, (_, i) => [0.2 + 0.018 * Math.abs(Math.sin((i * Math.PI) / 2)), -0.18 + i * 0.02] as [number, number]), 0, 0, 14))
  const iron = p.get('fitting', 'iron'); beam(iron, [0, y + 0.55, 0], [0, y + 0.3, 0], 0.05); beam(iron, [0, y + 0.3, 0], [0.12, y + 0.24, 0], 0.045); beam(iron, [0.12, y + 0.24, 0], [0.13, y + 0.36, 0], 0.04)
}
