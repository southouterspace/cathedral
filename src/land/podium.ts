import * as THREE from 'three'
import type { Vec3 } from '../build/mesh'
import { Pieces } from '../build/pieces'
import { pits, sunk } from '../chapels/crypt'
import { BATTER, PAVING, walk, type Flight, type P2, type Site } from './site'

/** From this fall on, a low wall keeps people from the edge, and piers stiffen the face. */
const RAIL = 1.2, STIFF = 3
const DEEP = 0.8

/** One spot on the edge: where it is, which way is out, and how low the ground lies there. */
interface Spot { x: number; z: number; nx: number; nz: number; along: number; low: number; corner: boolean; edge: number }

/** The stone that carries the church over falling ground: its paving, its walls down to the earth, and the steps from its doors. `fallen` opens the paving over galleries that have given way. */
export function podium(s: Site, fallen = false): Pieces {
  const p = new Pieces(), o = s.outline, n = o.length, wall = p.get('floor', 'wall'), cut = p.get('floor', 'dressed'), flat = p.get('floor', 'paving')
  const normal = (i: number): P2 => { const a = o[i], b = o[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
  // ---- Paving, open over the stairs and rooms of a crypt
  const c = s.plan.crypt, sheet = new THREE.Shape(o.map(([x, z]) => new THREE.Vector2(x, -z))); if (c) for (const h of [...pits(c, s.plan), ...(fallen && c.ring ? [sunk(c, s.plan)] : [])]) sheet.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))))
  flat.addGeometry(new THREE.ShapeGeometry(sheet), (x, y) => [x, PAVING, -y], () => [0, 1, 0])

  // ---- The face of the walls
  const spots: Spot[] = []; let along = 0, last: P2 | null = null
  walk(o, 1.5, (x, z, edge) => {
    if (last) along += Math.hypot(x - last[0], z - last[1]); last = [x, z]
    const corner = Math.hypot(x - o[edge][0], z - o[edge][1]) < 1e-6, a = normal(edge), b = corner ? normal((edge + n - 1) % n) : a, k = 1 + a[0] * b[0] + a[1] * b[1]
    spots.push({ x, z, nx: (a[0] + b[0]) / Math.max(0.5, k), nz: (a[1] + b[1]) / Math.max(0.5, k), along, low: s.hold(s.natural(x, z), 0), corner, edge })
  })
  const at = (q: Spot, out: number, y: number): Vec3 => [q.x + q.nx * out, y, q.z + q.nz * out], m = spots.length, next = (i: number) => spots[(i + 1) % m], round = (q: Spot, r: Spot) => (r.along > q.along ? r.along : q.along + Math.hypot(r.x - q.x, r.z - q.z))
  /** A strip of the face between two heights, each with its own distance outwards. */
  const strip = (b: typeof wall, i: number, o0: [number, number], y0: [number, number], o1: number, y1: number) => { const q = spots[i], r = next(i), u = q.along, v = round(q, r); b.quad(at(q, o0[0], y0[0]), at(r, o0[1], y0[1]), at(r, o1, y1), at(q, o1, y1), [[u, y0[0]], [v, y0[1]], [v, y1], [u, y1]]) }
  for (let i = 0; i < m; i++) {
    const f0 = spots[i].low - DEEP, f1 = next(i).low - DEEP
    strip(wall, i, [-f0 * BATTER, -f1 * BATTER], [f0, f1], 0, -0.3); strip(cut, i, [0, 0], [-0.3, -0.3], 0.12, -0.22); strip(cut, i, [0.12, 0.12], [-0.22, -0.22], 0.12, PAVING - 0.02); strip(cut, i, [0.12, 0.12], [PAVING - 0.02, PAVING - 0.02], -0.3, PAVING + 0.005)
  }

  // ---- Low walls along the edge, left open where steps begin
  const opened = (q: Spot) => s.flights.some(f => f.start < 0.1 && Math.abs((q.x - f.x) * f.dx + (q.z - f.z) * f.dz) < 0.3 && Math.abs((q.x - f.x) * f.dz - (q.z - f.z) * f.dx) < f.half + 0.1)
  const railed = spots.map((q, i) => Math.max(-q.low, -next(i).low) > RAIL && !opened(q) && !opened(next(i)))
  railed.forEach((on, i) => {
    if (!on) return
    const q = spots[i], r = next(i), T = 0.95, t = T - 0.14; strip(wall, i, [-0.05, -0.05], [PAVING, PAVING], -0.05, t); strip(cut, i, [-0.05, -0.05], [t, t], 0.02, t + 0.04); strip(cut, i, [0.02, 0.02], [t + 0.04, t + 0.04], -0.02, T); strip(cut, i, [-0.02, -0.02], [T, T], -0.43, T); strip(cut, i, [-0.43, -0.43], [T, T], -0.47, t + 0.04); strip(cut, i, [-0.47, -0.47], [t + 0.04, t + 0.04], -0.4, t); strip(wall, i, [-0.4, -0.4], [t, t], -0.4, PAVING)
    if (!railed[(i + m - 1) % m]) cut.quad(at(q, -0.43, PAVING), at(q, -0.02, PAVING), at(q, -0.02, T), at(q, -0.43, T)); if (!railed[(i + 1) % m]) cut.quad(at(r, -0.02, PAVING), at(r, -0.43, PAVING), at(r, -0.43, T), at(r, -0.02, T))
  })

  // ---- Piers against the tall parts of the face
  for (let e = 0; e < n; e++) {
    const [ax, az] = o[e], [bx, bz] = o[(e + 1) % n], long = Math.hypot(bx - ax, bz - az); if (long < 4.5) continue
    const k = Math.max(1, Math.round(long / 6.5)), ux = (bx - ax) / long, uz = (bz - az) / long, [nx, nz] = normal(e)
    for (let j = 0; j < k; j++) {
      const t = ((j + 0.5) / k) * long, x = ax + ux * t, z = az + uz * t, low = s.hold(s.natural(x, z), 0); if (low > -STIFF || s.flights.some(f => f.start < 0.1 && Math.hypot(x - f.x, z - f.z) < f.half + 1.6)) continue
      const P = (w: number, out: number, y: number): Vec3 => [x + ux * w + nx * out, y, z + uz * w + nz * out], h = 0.65, y1 = -1.6, y0 = -0.75, foot = low - DEEP, out = 0.75, toe = out - foot * BATTER
      wall.quad(P(-h, toe, foot), P(h, toe, foot), P(h, out, y1), P(-h, out, y1)); wall.quad(P(h, toe, foot), P(h, -0.1, foot), P(h, -0.1, y1), P(h, out, y1)); wall.quad(P(-h, -0.1, foot), P(-h, toe, foot), P(-h, out, y1), P(-h, -0.1, y1))
      cut.quad(P(-h, out + 0.06, y1), P(h, out + 0.06, y1), P(h, 0, y0), P(-h, 0, y0)); cut.quad(P(h, out + 0.06, y1), P(h, 0, y1), P(h, 0, y0), P(h, 0, y0)); cut.quad(P(-h, 0, y1), P(-h, out + 0.06, y1), P(-h, 0, y0), P(-h, 0, y0))
    }
  }
  for (const f of s.flights) steps(p, s, f)
  return p
}

/** Steps with a landing every so often, between two low walls that go down beside them. */
function steps(p: Pieces, s: Site, f: Flight) {
  const wall = p.get('floor', 'wall'), cut = p.get('floor', 'dressed'), flat = p.get('floor', 'paving'), P = (w: number, d: number, y: number): Vec3 => [f.x + f.dx * d + f.dz * w, y, f.z + f.dz * d - f.dx * w], h = f.half, ground = (w: number, d: number) => { const [x, , z] = P(w, d, 0); return Math.min(s.hold(s.natural(x, z), d), 0) }
  let y = f.treads[0].y + 0.165
  for (const t of f.treads) {
    cut.quad(P(-h, t.s0, t.y), P(h, t.s0, t.y), P(h, t.s0, y), P(-h, t.s0, y)); const top = t.s1 - t.s0 > 1 ? flat : cut; top.quad(P(-h, t.s1, t.y), P(h, t.s1, t.y), P(h, t.s0, t.y), P(-h, t.s0, t.y)); y = t.y
  }
  // The side walls follow the slope of each run and lie level beside its landing.
  const end = f.treads[f.treads.length - 1], runs: [number, number, number, number][] = []; let s0 = f.start, y0 = f.treads[0].y + 0.165
  for (const t of f.treads) { if (t.s1 - t.s0 > 1) { runs.push([s0, y0, t.s0, t.y], [t.s0, t.y, t.s1, t.y]); s0 = t.s1; y0 = t.y } } if (end.s1 > s0 + 0.01) runs.push([s0, y0, end.s1, end.y])
  for (const k of [1, -1]) for (const [a, ya, b, yb] of runs) {
    const i = k * h, o = k * (h + 0.5), up = 0.42, q = (w: number[][]) => w as unknown as Vec3[], face = (b2: typeof wall, v: Vec3[]) => (k > 0 ? b2.quad(v[0], v[1], v[2], v[3]) : b2.quad(v[3], v[2], v[1], v[0]))
    const ga = Math.min(ground(o, a), ground(i, a), ya) - DEEP, gb = Math.min(ground(o, b), ground(i, b), yb) - DEEP
    face(wall, q([P(o, b, gb), P(o, a, ga), P(o, a, ya + up), P(o, b, yb + up)])); face(wall, q([P(i, a, ya - 0.3), P(i, b, yb - 0.3), P(i, b, yb + up), P(i, a, ya + up)])); face(cut, q([P(i, a, ya + up), P(i, b, yb + up), P(o, b, yb + up), P(o, a, ya + up)]))
    if (b >= f.end - 0.01) face(cut, q([P(i, b, gb), P(o, b, gb), P(o, b, yb + up), P(i, b, yb + up)])); if (a <= f.start + 0.01) face(cut, q([P(o, a, ga), P(i, a, ga), P(i, a, ya + up), P(o, a, ya + up)]))
  }
}
