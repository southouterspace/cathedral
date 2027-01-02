import { opensAt } from '../chapels/beside'
import { numbered } from '../chapels/design'
import { platformOf } from '../sanctuary/place'
import { stallsOf } from '../seating/stalls'
import * as THREE from 'three'
import { crossBays, great } from './great'
import { crucifix, robed } from './figures'
import { nicheAt, pinnacle, walled, type Yard } from './front'
import { labyrinthAt, type Lying } from '../labyrinth/place'
import { band, draw, gauge, ring, type P as Flat } from '../labyrinth/shape'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import { shaft } from './pieces'
import { archPoints, ccw, foil, opening, poly, rollProfile } from './shapes'
import { keepsStraight, leastSwell, waveOf } from '../wave/wave'

const at = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
/** A raised floor, for whoever walks there. */
export interface Step { x0: number; x1: number; z0: number; z1: number; y: number; /** Only this far from the middle of the apse. */ r?: number }
/** Where a candle or a lamp burns. Large ones light the stone about them. */
export interface Lamp { x: number; y: number; z: number; power: number; /** The candles of one statue, lit only for whoever is near. */ small?: true }

const circle = (r: number, n: number, y = 0, cx = 0, cz = 0): Vec3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r] })
/** A flat band on the floor, `w` wide, along a path. */
function ribbon(b: MeshBuilder, path: [number, number][], w: number, y: number) {
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * w * 0.5, nz = ((x1 - x0) / l) * w * 0.5
    b.quad([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz])
  }
}
/** The labyrinth in the floor: its ground, the lines between the ways or the way itself, its heart and its cusps. */
function labyrinth(p: Yard['p'], { maze, r, z }: Lying) {
  const t = draw(maze, r), y = 0.006, // A three-cornered piece, turned so that its face is up.
    fan = (b: MeshBuilder, [a, c, e]: Flat[], h: number) => { const facing = (c[1] - a[1]) * (e[0] - a[0]) - (c[0] - a[0]) * (e[1] - a[1]) > 0; const q = up(facing ? e : c, h); b.quad(up(a, h), up(facing ? c : e, h), q, q) }, cut = (s: 'limestone' | 'marble' | 'dark' | 'bronze') => p.get('floor', ({ limestone: 'dressed', marble: 'white', dark: 'black', bronze: 'bronze' } as const)[s]), b = cut(maze.stone), up = ([x, c]: Flat, h = y): Vec3 => [x, h, z + c], lay = (b: MeshBuilder, path: Flat[], w: number, ends = 0) => { for (const [i, j, k, l] of band(path, w, ends)) b.quad(up(i), up(j), up(k), up(l)) }
  { const g = cut(maze.ground), o = ring(maze.outline, t.m.out + t.m.line / 2, 96); o.forEach((q, i) => fan(g, [[0, 0], q, o[(i + 1) % o.length]], 0.003)) }
  if (maze.lay === 'line') for (const q of t.walls) lay(b, q, t.m.line, t.m.line / 2)
  else { for (const q of [t.trod, ...t.loops]) lay(b, q, t.m.path) }
  for (const q of t.heart) lay(b, q, t.bold)
  // Each cusp is fanned out from the middle of its foot.
  for (const q of t.cusps) { const e = q[q.length - 2], f = q[q.length - 1], c: Flat = [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2]; for (let i = 0; i < 6; i++) fan(b, [c, q[i], q[i + 1]], y) }
}

export interface Fitted { steps: Step[]; lamps: Lamp[]; /** Where the high altar stands along the church, once its sanctuary has been designed. */ altar?: number }

/** Everything the liturgy needs: altar, rood, stalls, lights and floor. */
export function furnish({ d, l, p, coarse, niches }: Yard): Fitted {
  const g = l.g, steps: Step[] = [], lamps: Lamp[] = [], gold = () => p.get('fitting', 'gold'), stone = () => p.get('fitting', 'dressed')
  const flame = (x: number, y: number, z: number, k = 1) => { p.get('fitting', 'flame').lathe([[0, y], [0.016 * k, y + 0.03 * k], [0.021 * k, y + 0.06 * k], [0.008 * k, y + 0.12 * k], [0, y + 0.15 * k]], x, z, 6) }
  const candle = (x: number, y: number, z: number, h: number, r = 0.026) => { p.get('fitting', 'wax').lathe([[r, y], [r * 0.92, y + h], [0, y + h - 0.005]], x, z, 8); flame(x, y + h, z, 1 + r * 12) }

  // Over a columned crypt the choir and all that stands in it are raised.
  const c = l.crypt?.kind === 'hall' ? l.crypt : null, up = c?.raise ?? 0, aloft = (work: () => void) => { if (up) p.from(at(0, up, 0), work); else work() }
  if (c) {
    for (let i = 0; i < c.count; i++) steps.push({ x0: -c.side, x1: c.side, z0: c.front - 0.01, z1: c.start - (i * (c.start - c.front)) / c.count, y: ((i + 1) * c.raise) / c.count })
    steps.push({ x0: -g.a, x1: g.a, z0: -l.east, z1: c.front, y: c.raise }, { x0: -g.a, x1: g.a, z0: -l.east - g.a, z1: -l.east + 0.01, y: c.raise, r: l.apothem })
  }

  const n = Math.round(d.altarSteps), rise = 0.17, tread = 0.42, zA = platformOf(d, l.east, g.a).z, half = Math.min(3.1, g.a * 0.42)
  aloft(() => {
  // ---- High altar, unless a sanctuary has been designed, which is built by itself
  if (!d.sanctuary) {
  // High altar, raised on its steps, facing west down the whole church
  for (let i = 0; i < n; i++) {
    const o = (n - 1 - i) * tread, s = { x0: -half - o, x1: half + o, z0: zA - 1.5 - o * 0.5, z1: zA + 1.9 + o, y: (i + 1) * rise }
    p.get('fitting', coarse ? 'dressed' : 'marble').box([s.x0, i * rise, s.z0], [s.x1, s.y, s.z1], true); steps.push({ ...s, y: s.y + up })
  }
  const y = n * rise, w = Math.min(1.75, half * 0.62)
  stone().box([-w, y, zA - 0.55], [w, y + 0.96, zA + 0.55])
  if (!coarse) {
    // Arches on its front, a slab of marble, and fair linen falling at the ends.
    p.from(at(0, 0, zA + 0.55, -Math.PI / 2), () => {
      const k = 7, a = w / k, b = p.get('fitting', 'gold')
      for (let i = 0; i < k; i++) b.sweep([[0, y + 0.14, -w + a * (2 * i + 1) - a * 0.8], ...archPoints(a * 0.8, a * 1.1, y + 0.52, 7, -w + a * (2 * i + 1)).map(([s, yy]) => [0, yy, s] as Vec3), [0, y + 0.14, -w + a * (2 * i + 1) + a * 0.8]], [1, 0, 0], rollProfile(0.022, 5))
    })
    p.get('fitting', 'marble').box([-w - 0.12, y + 0.96, zA - 0.65], [w + 0.12, y + 1.08, zA + 0.65])
    p.get('fitting', 'linen').box([-w - 0.13, y + 1.078, zA - 0.52], [w + 0.13, y + 1.095, zA + 0.66]); p.get('fitting', 'linen').box([-w - 0.13, y + 0.94, zA + 0.65], [w + 0.13, y + 1.09, zA + 0.665])
    for (const k of [1, -1]) p.get('fitting', 'linen').box([k * (w + 0.12) - 0.012, y + 0.3, zA - 0.5], [k * (w + 0.12) + 0.012, y + 1.09, zA + 0.5])
    // A retable of gilded arches, highest in the middle.
    const zr = zA - 0.55, count = 7, a = (w + 0.05) / count, base = y + 1.1
    gold().box([-w - 0.05, base, zr - 0.1], [w + 0.05, base + 0.14, zr + 0.06])
    p.from(at(0, 0, zr, -Math.PI / 2), () => {
      const b = p.get('fitting', 'gold')
      for (let i = 0; i < count; i++) {
        const c = -w - 0.05 + a * (2 * i + 1), h = i === 3 ? 1.55 : 1.0 + (3 - Math.abs(i - 3)) * 0.07, sp = base + h * 0.55
        b.slab(walled([[c - a, base + 0.12], [c + a, base + 0.12], [c + a, base + h * 0.88], [c, base + h * 1.18], [c - a, base + h * 0.88]], [opening(a * 0.76, base + 0.2, sp, a * 1.1, 6, c)]), -0.02, 0.05, 0, 1)
        b.box([-0.06, base + 0.12, c - a], [-0.02, base + h * 0.86, c + a])
        p.from(at(0.0, base + 0.2, c), () => robed(p.get('fitting', 'gold'), h * 0.62, { seed: i, plinth: false, halo: p.get('fitting', 'gold') }))
      }
    })
    for (let i = 0; i <= count; i++) pinnacle(gold(), -w - 0.05 + a * 2 * i, zr, base + 0.1, i === 3 || i === 4 ? 2.1 : 1.5, 0.045, 0, false)
    // Candles stand to either side of the cross.
    const each = Math.round(d.altarCandles / 2)
    for (const k of [1, -1]) for (let i = 0; i < each; i++) {
      const x = k * (0.42 + ((w - 0.55) * (i + 0.5)) / Math.max(1, each)), z = zA - 0.2, h = 0.42 + 0.06 * (each - i)
      gold().lathe([[0.11, y + 1.1], [0.1, y + 1.13], [0.03, y + 1.17], [0.045, y + 1.17 + h * 0.4], [0.026, y + 1.17 + h * 0.5], [0.026, y + 1.1 + h], [0.075, y + 1.13 + h], [0.02, y + 1.15 + h]], x, z, 12); candle(x, y + 1.14 + h, z, 0.5)
    }
    p.from(at(0, y + 1.1, zA - 0.28, -Math.PI / 2), () => { p.get('fitting', 'gold').lathe([[0.17, 0], [0.15, 0.05], [0.04, 0.12], [0.03, 0.3]], 0, 0, 12); p.from(at(0, 0.28, 0), () => crucifix(p.get('fitting', 'gold'), p.get('fitting', 'gold'), p.get('fitting', 'marble'), p.get('fitting', 'gold'), 1.35)) })
    // Tall standards at the foot of the steps, and the lamp that never goes out.
    for (const k of [1, -1]) { const x = k * (half + (n - 1) * tread + 0.45), z = zA + 1.2; gold().lathe([[0.26, 0], [0.24, 0.06], [0.07, 0.16], [0.045, 0.4], [0.08, 0.95], [0.04, 1.0], [0.04, 1.7], [0.15, 1.78], [0.03, 1.8]], x, z, 14); candle(x, 1.79, z, 0.9, 0.045) }
    const ly = Math.min(g.capital * 0.72, 6), lz = zA + 3.4
    gold().lathe([[0, ly - 0.32], [0.05, ly - 0.24], [0.2, ly - 0.1], [0.24, ly + 0.05], [0.26, ly + 0.08], [0.2, ly + 0.06]], 0, lz, 16); flame(0, ly + 0.06, lz, 2.4)
    for (let i = 0; i < 3; i++) { const a0 = (i / 3) * Math.PI * 2; p.get('fitting', 'iron').sweep([[Math.cos(a0) * 0.24, ly + 0.07, lz + Math.sin(a0) * 0.24], [0, ly + 1.5, lz]], [Math.sin(a0), 0, -Math.cos(a0)], [[-0.008, 0], [0, 0.01], [0.008, 0], [0, -0.01]], false) }
    p.get('fitting', 'iron').lathe([[0.012, ly + 1.45], [0.012, g.H - 0.4 - up]], 0, lz, 5)
    lamps.push({ x: 0, y: y + 2.4 + up, z: zA + 0.7, power: 1 }, { x: 0, y: ly + up, z: lz, power: 0.35 })
  }

  }

  // ---- Choir stalls: two rows on each side, the back one under canopies
  const stalls = stallsOf(d, l)
  if (stalls) {
    const { from, to, seat, count, back: xb } = stalls, high = Math.min(4.6, g.capital * 0.62)
    for (const k of [1, -1]) {
      const oak = p.get('fitting', 'timber'), X = (a: number, b: number): [number, number] => (k > 0 ? [a, b] : [-b, -a]), bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => { const [a, b] = X(x0, x1); oak.box([a, y0, z0], [b, y1, z1]) }
      bx(xb - 1.35, 0, -to, xb, 0.34, -from); steps.push({ x0: Math.min(k * (xb - 1.35), k * xb), x1: Math.max(k * (xb - 1.35), k * xb), z0: -to, z1: -from, y: 0.34 + up })
      bx(xb - 0.05, 0, -to, xb + 0.06, high, -from); bx(xb - 0.62, high, -to, xb + 0.06, high + 0.14, -from)
      bx(xb - 1.95, 0, -to, xb - 1.86, 1.02, -from); bx(xb - 1.52, 0.34, -to, xb - 1.44, 1.3, -from); bx(xb - 1.62, 1.28, -to, xb - 1.28, 1.34, -from)
      if (coarse) continue
      for (let i = 0; i <= count; i++) {
        const z = -from - i * ((to - from) / count)
        bx(xb - 0.6, 0.34, z - 0.035, xb, 1.42, z + 0.035); bx(xb - 0.66, 1.4, z - 0.07, xb - 0.05, 1.47, z + 0.07); bx(xb - 1.95, 0, z - 0.035, xb - 1.4, 0.95, z + 0.035)
        shaft(oak, 0.035, 1.46, high - 0.42, k * (xb - 0.52), z, { base: 0.06, cap: 0.12, seg: 7, leaves: 4 })
        pinnacle(oak, k * (xb - 0.52), z, high + 0.1, 1.15, 0.06, 0, false)
        if (i === count) continue
        const c = z - (to - from) / count / 2, hw = seat / 2 - 0.05
        bx(xb - 0.55, 0.78, c - hw, xb - 0.05, 0.83, c + hw); bx(xb - 1.86, 0.42, c - hw, xb - 1.5, 0.47, c + hw)
        const face = k * (xb - 0.54), edge: P2[] = [[c + hw + 0.04, high - 0.45], ...archPoints(hw, hw * 1.25, high - 0.42, 6, c).reverse(), [c - hw - 0.04, high - 0.45], [c - hw - 0.04, high + 0.02], [c, high + 0.62], [c + hw + 0.04, high + 0.02]]
        oak.slab(poly(new THREE.Shape(), ccw(edge)), face - 0.03, face + 0.03, 0, 1)
      }
    }
    // A great eagle desk stands between the two sides.
    if (!coarse) { const z = -(from + to) / 2; gold().lathe([[0.36, 0], [0.34, 0.08], [0.1, 0.2], [0.07, 0.6], [0.13, 0.72], [0.06, 0.84], [0.06, 1.12], [0.17, 1.24], [0.12, 1.32], [0, 1.36]], 0, z, 16); p.from(new THREE.Matrix4().makeRotationX(-0.55).setPosition(0, 1.48, z), () => { p.get('fitting', 'gold').box([-0.36, 0, -0.02], [0.36, 0.05, 0.42]); p.get('fitting', 'linen').box([-0.3, 0.05, 0.03], [0.3, 0.1, 0.38]) }) }
  }

  })

  // ---- The rood: the Crucified between his Mother and John, over the way into the choir
  const zR = -g.a - 0.1, yR = d.choirScreen === 'screen' ? Math.min(5.2, g.capital * 0.72) : Math.min(g.arcadeTop * 0.92, g.capital * 1.25), span = g.a - g.D * 0.45
  if (d.choirScreen !== 'open') {
    if (d.choirScreen === 'rood') {
      const oak = p.get('fitting', 'timber'); oak.box([-span, yR - 0.55, zR - 0.22], [span, yR, zR + 0.22])
      if (!coarse) { for (const s of [1, -1]) gold().sweep([[-span, yR - 0.06, zR + s * 0.22], [span, yR - 0.06, zR + s * 0.22]], [0, 1, 0], [[-0.05, 0], [0, -s * 0.05], [0.05, 0]]); for (let i = -9; i <= 9; i++) gold().sweep(circle(0.13, 14, 0).map(([a, , b]) => [(i * span) / 10 + a, yR - 0.29 + b, zR + 0.225] as Vec3), [0, 0, 1], rollProfile(0.02, 4), true) }
    } else {
      // A stone screen of seven arches, the middle one the way through.
      const arches = 7, a = span / arches
      p.from(at(0, 0, zR, -Math.PI / 2), () => {
        const doors = Array.from({ length: arches }, (_, i) => { const c = -span + a * (2 * i + 1), h = a * 0.78; return i === 3 ? [[c - h, 0], ...archPoints(h, h * 1.4, yR * 0.6, coarse ? 3 : 9, c), [c + h, 0]] as P2[] : null })
        const mid = doors[3]!, holes = coarse ? [] : Array.from({ length: arches }, (_, i) => i).filter(i => i !== 3).map(i => opening(a * 0.7, 1.35, yR * 0.6, a * 1.0, 9, -span + a * (2 * i + 1)))
        p.get('fitting', 'dressed').slab(walled([[-span, 0], ...mid, [span, 0], [span, yR - 0.5], [-span, yR - 0.5]], holes), -0.25, 0.25, 0, 1); p.get('fitting', 'dressed').box([-0.9, yR - 0.5, -span], [0.9, yR, span])
        if (coarse) return
        for (let i = 0; i <= arches; i++) { const z = -span + 2 * a * i; for (const s of [1, -1]) shaft(p.get('fitting', 'dressed'), 0.09, 0, yR - 0.5, s * 0.5, Math.max(-span + 0.1, Math.min(span - 0.1, z)), { base: 0.2, cap: 0.3, seg: 10, leaves: 5, carving: d }) }
        for (let i = 0; i < arches * 2; i++) p.get('fitting', 'dressed').slab(walled([[-span + a * i, yR], [-span + a * (i + 1), yR], [-span + a * (i + 1), yR + 1], [-span + a * i, yR + 1]], [foil(-span + a * (i + 0.5), yR + 0.5, Math.min(0.42, a * 0.42), 4)]), 0.78, 0.9, 0, 1)
      })
    }
    if (!coarse) {
      const big = Math.min(6.4, (g.spring - yR) * 0.62), oak = () => p.get('fitting', 'timber')
      p.from(at(0, yR, zR, -Math.PI / 2), () => crucifix(oak(), p.get('fitting', 'gold'), p.get('fitting', 'linen'), p.get('fitting', 'gold'), big))
      for (const k of [1, -1]) { const m = at(k * big * 0.48, yR, zR, -Math.PI / 2); niches.push(nicheAt(m, big * 0.44, k < 0 ? 'mary' : 'john')) }
      for (let i = -6; i <= 6; i++) if (Math.abs(i) > 0) candle((i * span) / 7, yR, zR + 0.14, 0.4, 0.03)
      lamps.push({ x: 0, y: yR + 1.2, z: zR + 1.4, power: 0.5 })
    }
  }

  // ---- A crown of lights over the crossing, walled and gated like the heavenly city
  const gates = Math.round(d.corona)
  if (gates > 2) {
    const R = Math.min(3.2, g.a * 0.42), cy = Math.min(g.arcadeTop * 0.86, 11), seg = gates * 6, b = gold(), wall = (r0: number, r1: number, y0: number, y1: number) => b.lathe([[r0, y0], [r1, y1], [r1 - 0.03, y1], [r0 - 0.03, y0], [r0, y0]], 0, 0, coarse ? 12 : seg)
    wall(R, R, cy, cy + 0.36)
    if (!coarse) {
      wall(R + 0.03, R + 0.03, cy + 0.02, cy + 0.07); wall(R + 0.03, R + 0.03, cy + 0.29, cy + 0.34)
      for (let i = 0; i < gates; i++) {
        const a = (i / gates) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R
        b.lathe([[0, cy - 0.16], [0.09, cy - 0.06], [0.13, cy], [0.13, cy + 0.44], [0.16, cy + 0.47], [0.16, cy + 0.52], [0.02, cy + 0.86], [0, cy + 0.9]], x, z, 8)
        for (let j = 1; j < 6; j++) { const q = a + (j / 6) * ((Math.PI * 2) / gates); candle(Math.cos(q) * R, cy + 0.36, Math.sin(q) * R, 0.17, 0.02) }
        if (i % 3 === 0) p.get('fitting', 'iron').sweep([[x, cy + 0.5, z], [0, cy + 4.6, 0]], [Math.sin(a), 0, -Math.cos(a)], [[-0.012, 0], [0, 0.014], [0.012, 0], [0, -0.014]])
      }
      p.get('fitting', 'iron').lathe([[0.016, cy + 4.5], [0.016, l.dome ? (l.dome.eye ? (l.dome.lantern ? l.dome.lantern.y + l.dome.lantern.h * 0.56 : l.dome.crown) : l.dome.crown - 0.2) : g.H - 0.2]], 0, 0, 5)
      lamps.push({ x: 0, y: cy + 0.2, z: 0, power: 1.6 })
    }
  }

  // ---- Twelve crosses on the walls, anointed when the church was consecrated, each with its light
  if (d.crosses === 'yes' && !coarse) {
    // They stand under the aisle windows, six to a side, spread evenly from the doors to the choir.
    const x = g.outer - g.outerWall / 2, r = 0.3, cy = Math.min(1.75, Math.min(2.6, g.arcadeTop * 0.22) - r - 0.3), mouth = l.beside ? l.beside.half : 0, waves = waveOf(d, g)
    for (const k of [1, -1]) for (const mid of crossBays(l)) {
      // Where a chapel opens, the cross is on the stone between its mouth and the shafts of the pier.
      const z = opensAt(l, mid) ? mid + (mouth + g.L / 2 - 0.46) / 2 : mid
      const out = waves && !opensAt(l, mid) && !keepsStraight(d, l, 0, mid) ? leastSwell(waves, r, cy - r, cy + r) : 0
      p.from(at(k * (x + out), cy, z, k > 0 ? 0 : Math.PI), () => {
        const face = (f: 'marble' | 'dark' | 'gold', pts: P2[], out: number) => p.get('fitting', f).slab(poly(new THREE.Shape(), ccw(pts)), -out, 0.02, 0, 1), ring = (q: number): P2[] => circle(q, 32).map(c => [c[0], c[2]])
        face('gold', ring(r), 0.03); face('dark', ring(r * 0.9), 0.036)
        // Four arms that widen outwards.
        for (let j = 0; j < 4; j++) { const c = Math.cos((j * Math.PI) / 2), s = Math.sin((j * Math.PI) / 2), T = (u: number, v: number): P2 => [u * c - v * s, u * s + v * c]; face('gold', [T(-r * 0.09, 0), T(r * 0.09, 0), T(r * 0.3, r * 0.8), T(-r * 0.3, r * 0.8)], 0.045) }
        const arm = p.get('fitting', 'iron'), y = -r - 0.2
        arm.box([-0.26, y - 0.012, -0.012], [0.02, y + 0.012, 0.012]); arm.lathe([[0.012, y], [0.06, y + 0.03], [0.055, y + 0.04], [0, y + 0.035]], -0.26, 0, 10); candle(-0.26, y + 0.035, 0, 0.22, 0.016)
      })
    }
  }

  // ---- Altars, plinths and a frame for the great statues
  const own = great({ d, l, p, coarse, niches }, candle); steps.push(...own.steps); lamps.push(...own.lamps)

  // ---- The font by the west door
  const fx = -g.a * 0.0, fz = l.west - g.L * 0.62
  if (l.nave > 3) { const b = stone(); void fx; b.lathe([[1.25, 0], [1.25, 0.16], [0.95, 0.16], [0.95, 0.32], [0.42, 0.34], [0.36, 0.42], [0.34, 0.72], [0.62, 0.92], [0.7, 1.0], [0.7, 1.3], [0.58, 1.3], [0.5, 1.12], [0, 1.1]], g.a * 0.52, fz, 8) }

  // ---- Floor
  const floor = p.get('floor', 'paving'), o = g.outer + 0.5, F = (x0: number, x1: number, z0: number, z1: number, y0 = 0) => floor.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0])
  // The paving is left open over the stairs of a crypt, and where the choir stands over one.
  const open = l.crypt ? [...l.crypt.wells, ...(c ? [{ x0: -g.a, x1: g.a, z0: -l.east, z1: c.front }, { x0: -c.side, x1: c.side, z0: c.front, z1: c.start }] : [])] : []
  const zs = [...new Set([-l.east, l.west + 0.05, ...open.flatMap(h => [h.z0, h.z1])])].sort((a, b) => a - b)
  for (let i = 0; i < zs.length - 1; i++) { let x = -o; const z = (zs[i] + zs[i + 1]) / 2; for (const h of open.filter(h => h.z0 < z && h.z1 > z).sort((a, b) => a.x0 - b.x0)) { if (h.x0 > x) F(x, h.x0, zs[i], zs[i + 1]); x = h.x1 } F(x, o, zs[i], zs[i + 1]) }
  for (const k of [1, -1]) { const a = k * o, b = k * (l.south + 0.05); F(Math.min(a, b), Math.max(a, b), -o, o) }
  { const R = l.corner + (l.chapels ? 0 : 0.5), m = 24, r0 = c ? l.apothem : 0; for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI, b = ((i + 1) / m) * Math.PI, q = (t: number, r: number): Vec3 => [Math.cos(t) * r, 0, -l.east - Math.sin(t) * r]; floor.quad(q(a, R * 1.02), q(b, R * 1.02), q(b, r0), q(a, r0)) } }
  if (l.chapels) for (let i = 0; i < l.sides; i++) p.from(at(0, 0, -l.east, (i * 2 + 1) * l.half), () => { const b = p.get('floor', 'paving'), more = numbered(l.sides)[i] === 1 ? l.lady.long : 0, x1 = l.ring + 0.6 + l.straight + more, R = l.chapelR + 0.1; b.quad([l.ring - 0.9, 0.002, l.open], [x1 - more, 0.002, R], [x1 - more, 0.002, -R], [l.ring - 0.9, 0.002, -l.open]); if (more) b.quad([x1 - more, 0.002, R], [x1, 0.002, R], [x1, 0.002, -R], [x1 - more, 0.002, -R]); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j / 10) * Math.PI, c = a + Math.PI / 10; b.quad([x1, 0.002, 0], [x1 + Math.cos(c) * R, 0.002, Math.sin(c) * R], [x1 + Math.cos(a) * R, 0.002, Math.sin(a) * R], [x1, 0.002, 0]) } })
  // The place before the west doors, and its three steps.
  if (!d.land) F(-o - 6, o + 6, l.west + 0.05, l.west + 46, -0.012); if (!d.land) for (const k of [1, -1]) F(Math.min(k * l.south, k * (l.south + 12)), Math.max(k * l.south, k * (l.south + 12)), -o, o, -0.012)
  if (!coarse) {
    const x = g.a - g.D * 0.62, light = p.get('floor', 'marble'), dark = p.get('floor', 'dark'), zW = l.west - 0.1, lab = labyrinthAt(d, l)
    for (const k of [1, -1]) { ribbon(dark, [[k * x, zW], [k * x, c ? c.start : -l.east]], 0.22, 0.004); if (c) ribbon(dark, [[k * x, c.front - 0.3], [k * x, -l.east]], 0.22, 0.004 + up) }
    if (d.floorPattern !== 'plain') {
      const t = 0.62, lines = Math.ceil((zW + l.east) / t), across = Math.floor((x * 2 - 0.4) / t), x0 = (-across * t) / 2, { r: R, z: zl, maze } = lab
      for (let i = 0; i < lines; i++) for (let j = 0; j < across; j++) {
        const cx = x0 + (j + 0.5) * t, cz = zW - (i + 0.5) * t, h = t / 2 - 0.004
        if ((R && gauge(maze.outline, cx, cz - zl) < R + 0.5) || cz < zA - 1.6 || open.some(q => q.z1 - q.z0 < 8 && cx > q.x0 - h - 0.2 && cx < q.x1 + h + 0.2 && cz > q.z0 - h - 0.2 && cz < q.z1 + h)) continue
        const v = 0.003 + (c && cz < c.front ? up : 0)
        ;((i + j) % 2 ? light : dark).quad([cx - h, v, cz + h], [cx + h, v, cz + h], [cx + h, v, cz - h], [cx - h, v, cz - h])
      }
    }
    if (d.floorPattern === 'cosmati') {
      // Interlaced circles of coloured stone before the altar, as laid at Westminster in 1268.
      const disc = (cx: number, cz: number, r: number, f: 'gold' | 'marble' | 'dark', yy: number) => { const b = p.get('floor', f), c = circle(r, 40, yy, cx, cz); for (let i = 0; i < 40; i++) b.quad([cx, yy, cz], c[(i + 1) % 40], c[i], [cx, yy, cz]) }
      const put = (cz: number, S: number) => { p.get('floor', 'marble').quad([-S, 0.005, cz + S], [S, 0.005, cz + S], [S, 0.005, cz - S], [-S, 0.005, cz - S]); for (const [a, b, r] of [[0, 0, 0.42], [0.62, 0.62, 0.27], [-0.62, 0.62, 0.27], [0.62, -0.62, 0.27], [-0.62, -0.62, 0.27]]) { disc(a * S, cz + b * S, r * S, 'gold', 0.007); disc(a * S, cz + b * S, r * S * 0.9, 'dark', 0.009); disc(a * S, cz + b * S, r * S * 0.62, 'gold', 0.011); disc(a * S, cz + b * S, r * S * 0.55, 'marble', 0.013); disc(a * S, cz + b * S, r * S * 0.26, 'dark', 0.015) } }
      if (!lab.r || lab.maze.place === 'nave') put(0, g.a * 0.5)
      if (!d.sanctuary || d.sanctuary.paving === 'church') aloft(() => put(zA + 4.8 + n * tread, Math.min(1.9, g.a * 0.26)))
    }
    if (lab.r) labyrinth(p, lab)
  }
  return { steps, lamps }
}
