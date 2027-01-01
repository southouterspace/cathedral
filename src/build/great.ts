import * as THREE from 'three'
import { opensAt } from '../chapels/beside'
import { masterOf } from '../model/masters'
import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import type { Lamp, Step } from './fittings'
import { nicheAt, type Yard } from './front'
import type { P2, Vec3 } from './mesh'
import { archPoints, ccw, poly, rollProfile } from './shapes'
import { keepsStraight, leastSwell, waveOf } from '../wave/wave'

/** A place on an inner wall of the aisles made for a great statue. Its own x runs out of the wall, and its z along it. */
export interface Spot { id: string; where: string; usual: string; form: 'altar' | 'plinth' | 'wall' | 'pillar'; /** Shares the candles of the one beside it. */ beside?: true; x: number; z: number; turn: number }

/** Room an altar takes: half its width along the wall. */
const WIDE: Record<string, number> = { 'masters/pieta': 1.05, 'masters/bruges-madonna': 0.55, 'masters/mater-dolorosa': 0.8 }
/** The figures that stand under the windows of the aisles, from the doors eastward, with their side: 1 south, -1 north. The two that Donatello cast face each other by the font. */
const FIGURES: [id: string, where: string, usual: string, side: 1 | -1][] = [
  ['font-south', 'South aisle, by the font', 'masters/baptist', 1], ['font-north', 'North aisle, facing the font', 'masters/francis', -1],
  ['aisle-south', 'South aisle, nave', 'masters/ecclesia', 1], ['aisle-north', 'North aisle, nave', 'masters/kunigunde', -1],
  ['quire-north', 'North aisle, choir', 'masters/angel-bamberg', -1],
]

/** Which bays have a consecration cross under the window, the same on both sides, six at most, spread evenly from the doors to the choir. */
export function crossBays(l: Plan) {
  const L = l.g.L, mids = [...Array.from({ length: Math.max(0, l.nave - 2) }, (_, i) => l.corner + (i + 0.5) * L).reverse(), ...Array.from({ length: l.choir }, (_, i) => -l.corner - (i + 0.5) * L)], many = Math.min(6, mids.length)
  return Array.from({ length: many }, (_, i) => mids[many > 1 ? Math.round((i * (mids.length - 1)) / (many - 1)) : 0])
}

/** Half the width and the height of wall that each kind of place needs. */
const AGAINST: Record<Spot['form'], [half: number, high: number]> = { altar: [1.3, 3.4], wall: [0.55, 2.2], plinth: [0.5, 2.6], pillar: [0.3, 1.9] }
/** Where great statues stand in this church. A place that has no room is left out. */
export function greatSpots(d: BayDesign, l: Plan): Spot[] {
  const w = waveOf(d, l.g), L = l.g.L, all = spotsOn(d, l); if (!w) return all
  // On a waved wall they move out or in with it.
  return all.map(s => {
    const across = Math.abs(Math.abs(s.turn) - Math.PI / 2) < 0.01, along = across ? s.x : s.z, i = Math.floor((Math.abs(along) - l.corner) / L), mid = Math.sign(along) * (l.corner + (i + 0.5) * L)
    if (across ? keepsStraight(d, l, mid, 0) : keepsStraight(d, l, 0, mid)) return s
    const by = leastSwell(w, AGAINST[s.form][0], 0, AGAINST[s.form][1], Math.sign(along) * (along - mid))
    return across ? { ...s, z: s.z + Math.sign(s.z) * by } : { ...s, x: s.x + Math.sign(s.x) * by }
  })
}
function spotsOn(d: BayDesign, l: Plan): Spot[] {
  if (d.great !== 'yes') return []
  const g = l.g, face = g.outer - g.outerWall / 2, out: Spot[] = [], bay = (i: number) => l.corner + (i + 0.5) * g.L, south = Math.PI, room = g.L > 4.4 && g.A > 4
  // As at Saint Peter's, the Pietà is the first thing on the right when one comes in.
  if (room && l.nave > 1) {
    const z = bay(l.nave - 1)
    out.push({ id: 'tower-south', where: 'First on the right, under the south tower', usual: 'masters/pieta', form: 'altar', x: face, z, turn: south }, { id: 'tower-north', where: 'First on the left, under the north tower', usual: 'masters/bruges-madonna', form: 'altar', x: -face, z, turn: 0 })
  }
  // The altars of the arms look west, as every altar does.
  if (room && l.transept > 0) out.push({ id: 'arm-north', where: 'North transept', usual: 'masters/mater-dolorosa', form: 'altar', x: -bay(0), z: -face, turn: -Math.PI / 2 }, { id: 'arm-south', where: 'South transept, on the wall', usual: 'masters/taddei-tondo', form: 'wall', x: bay(0), z: -face, turn: -Math.PI / 2 },
    // Across from his Mother in her sorrow, the head of her crucified Son; across from one round of Our Lady another, with the boy John beside them.
    { id: 'arm-north-west', where: 'North transept, facing Our Lady of Sorrows', usual: 'masters/christ-crucified-bust', form: 'pillar', x: -bay(0), z: face, turn: Math.PI / 2 },
    { id: 'arm-south-west', where: 'South transept, west wall', usual: 'masters/pitti-tondo', form: 'wall', x: bay(0) - 0.85, z: face, turn: Math.PI / 2 }, { id: 'arm-south-boy', where: 'South transept, by the west wall', usual: 'masters/young-baptist-bust', form: 'pillar', x: bay(0) + 0.95, z: face, turn: Math.PI / 2 })
  if (g.L < 3) return out
  // Figures take the bays that have neither a cross nor a chapel.
  const taken = d.crosses === 'yes' ? crossBays(l) : [], free = (z: number) => !opensAt(l, z) && !taken.some(t => Math.abs(t - z) < 0.1)
  const nave = Array.from({ length: Math.max(0, l.nave - 1) }, (_, i) => bay(l.nave - 2 - i)).filter(free), choir = Array.from({ length: l.choir }, (_, i) => -bay(i)).filter(free)
  for (const [id, where, usual, k] of FIGURES) {
    const z = id.startsWith('font') ? nave[0] : id.startsWith('aisle') ? nave[1] : choir[0]
    if (z !== undefined) out.push({ id, where, usual, form: 'plinth', x: k * face, z, turn: k > 0 ? south : 0 })
  }
  // What was carved for the singers and the choir of one cathedral hangs together on the wall of the choir.
  if (room && choir.length) for (const [id, usual, o] of [['quire-south', 'singing-boys', 0], ['quire-south-book', 'prophet-book', 1.25], ['quire-south-cloak', 'prophet-cloak', -1.25]] as const) out.push({ id, where: `South aisle, choir, ${o ? (o < 0 ? 'on the left' : 'on the right') : 'on the wall'}`, usual: `masters/${usual}`, form: 'wall', x: face, z: choir[0] + o, turn: south, ...(o ? { beside: true as const } : {}) })
  return out
}

/** Builds the altars, plinths and frames, and gives each statue its place. */
export function great({ d, l, p, coarse, niches }: Yard, candle: (x: number, y: number, z: number, h: number, r?: number) => void): { steps: Step[]; lamps: Lamp[] } {
  const steps: Step[] = [], lamps: Lamp[] = []
  for (const s of greatSpots(d, l)) {
    const place = new THREE.Matrix4().makeRotationY(s.turn).setPosition(s.x, 0, s.z), part = (f: 'dressed' | 'marble' | 'dark' | 'gold' | 'linen') => p.get('fitting', f)
    const stand = (x: number, y: number, height: number, wide: number, deep: number, role: 'great' | 'relief' | 'bust') => niches.push({ ...nicheAt(place.clone().multiply(new THREE.Matrix4().setPosition(x, y, 0)), height, role), at: s.id, usual: s.usual, where: s.where, room: [wide, deep] })
    const light = (x: number, y: number, z: number) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(place); lamps.push({ x: q.x, y: q.y, z: q.z, power: 0.17, small: true }) }
    p.from(place, () => {
      if (s.form === 'wall') {
        // Dark marble behind it, in a gilded frame.
        const [w, tall] = masterOf(s.usual)!.size, h = w / 2 + 0.17, v = tall / 2 + 0.135, y = 1.5, arm = h + 0.24
        part('dark').box([-0.02, y - v, -h], [0.05, y + v, h]); stand(0.05, y - tall / 2, tall, w, 0.4, 'relief')
        if (!s.beside) light(0.95, 1.8, 0.7)
        // A candle on an iron arm to either side.
        if (!coarse && !s.beside) for (const z of [-arm, arm]) { const b = p.get('fitting', 'iron'); b.box([-0.02, 1.338, z - 0.012], [0.26, 1.362, z + 0.012]); b.lathe([[0.012, 1.35], [0.06, 1.38], [0.055, 1.39], [0, 1.385]], 0.26, z, 10); candle(0.26, 1.385, z, 0.24, 0.018) }
        if (!coarse) for (const [q, t] of [[0, 0.032], [0.065, 0.013]] as const) part('gold').sweep([[0.05, y - v + q, -h + q], [0.05, y - v + q, h - q], [0.05, y + v - q, h - q], [0.05, y + v - q, -h + q]], [1, 0, 0], rollProfile(t, 6), true)
        return
      }
      if (s.form === 'pillar') {
        // An eight-sided pillar that brings the face to the height of the eye.
        const x = 0.45, y = 1.3
        part('dressed').lathe([[0.3, 0], [0.3, 0.09], [0.2, 0.17], [0.17, 0.24], [0.17, y - 0.24], [0.25, y - 0.12], [0.25, y - 0.05]], x, 0, 8); part(coarse ? 'dressed' : 'marble').lathe([[0.27, y - 0.05], [0.27, y], [0, y]], x, 0, 8)
        stand(x, y, 0.5, 0.45, 0.36, 'bust')
        light(x + 0.7, 1.85, 0.4)
        if (!coarse) for (const z of [-0.5, 0.5]) { p.get('fitting', 'iron').lathe([[0.16, 0], [0.15, 0.03], [0.03, 0.09], [0.02, 0.3], [0.035, 0.66], [0.016, 0.7], [0.016, 1.16], [0.085, 1.21], [0, 1.215]], x, z, 10); candle(x, 1.21, z, 0.34, 0.02) }
        return
      }
      if (s.form === 'plinth') {
        const x = s.usual === 'masters/angel-bamberg' ? 0.76 : 0.6, y = 0.62
        part('dressed').lathe([[0.5, 0], [0.5, 0.1], [0.4, 0.17], [0.4, 0.48], [0.47, 0.55], [0.47, y], [0, y]], x, 0, 8)
        stand(x, y, 1.95, 1, 2 * x - 0.24, 'great'); light(x + 0.75, 1.75, 0.62)
        // A tall iron candlestick to either side.
        if (!coarse) for (const z of [-0.72, 0.72]) { p.get('fitting', 'iron').lathe([[0.16, 0], [0.15, 0.03], [0.03, 0.09], [0.02, 0.3], [0.035, 0.66], [0.016, 0.7], [0.016, 1.16], [0.085, 1.21], [0, 1.215]], x + 0.12, z, 10); candle(x + 0.12, 1.21, z, 0.34, 0.02) }
        return
      }
      const w = WIDE[s.usual], foot = 0.17, top = w < 0.7 ? 1.62 : 1.34, back = 0.17, x1 = back + 0.08 + 1.04, x2 = x1 + 0.72, t = Math.max(w, 0.95), W = w + 0.28, sp = top + (w < 0.7 ? 1.15 : 1.5)
      // A step of marble, and the table of the altar before the statue's own pedestal.
      part(coarse ? 'dressed' : 'marble').box([0, 0, -t - 0.55], [x2 + 0.75, foot, t + 0.55], true)
      const c = [[0, -t - 0.55], [x2 + 0.75, t + 0.55]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(place)); steps.push({ x0: Math.min(c[0].x, c[1].x), x1: Math.max(c[0].x, c[1].x), z0: Math.min(c[0].z, c[1].z), z1: Math.max(c[0].z, c[1].z), y: foot })
      part('dressed').box([0, foot, -w], [x1, top - 0.09, w]); part('marble').box([0, top - 0.09, -w - 0.05], [x1 + 0.04, top, w + 0.05])
      part('dressed').box([x1, foot, -t], [x2 - 0.06, 1.02, t]); part('marble').box([x1, 1.02, -t - 0.06], [x2, 1.12, t + 0.06])
      stand(back + 0.08 + 0.48, top, w < 0.7 ? 1.3 : 1.78, 2 * w, 0.98, 'great')
      light(x2 + 0.1, 1.85, t * 0.75)
      // Dark marble under a pointed arch, so that pale stone stands out from it and the window does not dazzle.
      const arch: P2[] = [[W, top - 0.3], ...archPoints(W, W * 1.15, sp, coarse ? 3 : 14, 0).reverse(), [-W, top - 0.3]]
      part('dark').slab(poly(new THREE.Shape(), ccw([...arch, [-W, 0.1], [W, 0.1]])), 0, back, 0, 1)
      if (coarse) return
      for (const [k, r] of [[1, 0.05], [0.9, 0.018]] as const) part('gold').sweep(arch.map(([z, y]) => [back, sp + (y - sp) * (y > sp ? k : 1), z * k] as Vec3), [1, 0, 0], rollProfile(r, 7))
      // Arches along the front of the table, fair linen, and two candles at either end.
      const n = Math.max(3, Math.round(t / 0.27)), a = t / n
      for (let i = 0; i < n; i++) { const z = -t + a * (2 * i + 1); part('gold').sweep([[x2 - 0.06, foot + 0.12, z - a * 0.78], ...archPoints(a * 0.78, a * 1.1, 0.62, 6, z).map(([q, y]) => [x2 - 0.06, y, q] as Vec3), [x2 - 0.06, foot + 0.12, z + a * 0.78]], [1, 0, 0], rollProfile(0.016, 5)) }
      part('linen').box([x1 + 0.1, 1.119, -t - 0.066], [x2 + 0.006, 1.134, t + 0.066]); part('linen').box([x2, 0.98, -t - 0.066], [x2 + 0.01, 1.134, t + 0.066])
      for (const e of [1, -1]) for (const i of [0, 1]) { const z = e * (t - 0.1 - i * 0.2), x = x1 + 0.3, h = 0.3 - i * 0.06; part('gold').lathe([[0.085, 1.134], [0.075, 1.155], [0.022, 1.18], [0.034, 1.134 + h * 0.5], [0.02, 1.134 + h * 0.6], [0.02, 1.12 + h], [0.055, 1.134 + h], [0, 1.14 + h]], x, z, 10); candle(x, 1.134 + h, z, 0.34, 0.018) }
    })
  }
  return { steps, lamps }
}
