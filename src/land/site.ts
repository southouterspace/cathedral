import type { Soil } from '../model/params'
import type { Plan } from '../model/plan'
import { CELL, HALF, SIDE, unpack, type LandDesign } from './design'
import { heightOf, unpackHeights, WIDE } from './real'

export type P2 = [number, number]
/**
 * The steepest angle at which each ground stands, in degrees, as its friction allows; sources.md says where they come from.
 * Banks are cut flatter than this by SAFE.
 */
export const STANDS: Record<Soil, number> = { rock: 62, gravel: 37, sand: 33, clay: 22 }
const SAFE = 1.25, rad = Math.PI / 180
export const steepest = (s: Soil) => Math.tan(STANDS[s] * rad)
export const bankOf = (s: Soil) => steepest(s) / SAFE
/** The earth about the platform lies a hand below its paving. */
export const KERB = 0.12, PAVING = -0.04
/** Steps to the doors. */
const RISE = 0.165, TREAD = 0.36, RUN = 14, REST = 1.5, MANY = 140
/** How much the platform's walls lean out towards their foot. */
export const BATTER = 1 / 14

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ease = (t: number) => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q) }

/** Steps down from a door. `s` runs outwards from the edge of the platform along (dx, dz). */
export interface Flight { id: string; x: number; z: number; dx: number; dz: number; half: number; start: number; end: number; treads: { s0: number; s1: number; y: number }[] }

/** The edge of the platform the church stands on: straight along the walls, in facets round the apse. Runs from the south-west, by the south, to the east and back by the north. */
export function outlineOf(l: Plan): P2[] {
  const g = l.g, clear = 1.6, hw = g.outer + g.bd + clear, tw = Math.max(hw, l.towerOut + 1.9 + clear), zw = l.west + l.front + Math.max(2.1, l.portal) + 3.2, zt = l.west - g.L - 1.9 - clear, xs = l.south + l.front + Math.max(2.1, l.portal * 0.62) + 3
  const R = Math.max(hw, l.ring + 0.6 + g.bd + clear, l.round - l.east + clear), n = l.sides * 2, wl = l.chapelR + 0.9 + clear, far = l.far + clear
  const south: P2[] = [[tw, zw]]
  if (tw > hw + 0.3) south.push([tw, Math.max(hw, zt)], [hw, Math.max(hw, zt)])
  south.push([hw, hw], [xs, hw], [xs, -hw], [hw, -hw])
  // Each facet touches the circle, so that nothing behind it is cut off.
  const r = R / Math.cos(Math.PI / (2 * n)), lady = l.lady.n > 0
  for (let i = 0; i < n / 2 + 0.5; i++) {
    const a = ((i + (n % 2 ? 0 : 0.5)) / n) * Math.PI, x = Math.cos(a) * r, z = -l.east - Math.sin(a) * r
    if (z > -hw - 0.2 || x < (lady ? wl + 0.2 : 0.01)) continue
    // The first facet grows out of the straight wall.
    south.push([Math.max(x, 0), z])
  }
  const first = south.findIndex((p, i) => i > 3 && p[1] < -hw - 0.1); if (first > 0 && south[first][0] > hw + 0.05) south.splice(first, 0, [hw, Math.min(-hw - 0.05, south[first][1] + (south[first][0] - hw))])
  if (lady) {
    const mid = -(far - wl), join = -l.east - Math.sqrt(Math.max(0, R * R - wl * wl)); south.push([wl, join])
    for (let i = 0; i <= 3; i++) { const a = (i / 7) * Math.PI, q = wl / Math.cos(Math.PI / 14); south.push([Math.cos(a) * q, Math.min(join - 0.1, mid - Math.sin(a) * q)]) }
  }
  const all = [...south, ...south.filter(p => p[0] > 0.01).reverse().map(([x, z]): P2 => [-x, z])]
  return all.filter((p, i) => { const q = all[(i + all.length - 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05 })
}

/** The ground about a church, and everything a walker, a mason or a shadow needs to know of it. */
export class Site {
  readonly outline: P2[]
  readonly moved: Float32Array
  readonly bank: number
  flights: Flight[] = []
  private way: P2
  private real: Float32Array[] | null
  private reach: [number, number, number, number]
  constructor(readonly land: LandDesign, readonly plan: Plan, readonly soil: Soil, moved?: Float32Array) {
    this.moved = moved ?? unpack(land.moved) ?? new Float32Array(SIDE * SIDE); this.outline = outlineOf(plan); this.bank = bankOf(soil); this.real = land.form === 'real' && land.real ? unpackHeights(land.real.heights) : null
    // North is -x and east is -z.
    const a = land.toward * rad; this.way = [-Math.cos(a), -Math.sin(a)]
    const xs = this.outline.map(p => p[0]), zs = this.outline.map(p => p[1]); this.reach = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
    this.lay()
  }
  /** The land as it was found, before any hand work, against the floor of the church. */
  found(x: number, z: number) {
    if (this.real) return heightOf(this.real, x, z) - this.land.floor
    const l = this.land, u = x * this.way[0] + z * this.way[1]; let h = 0
    if (l.form === 'slope') h = -l.height * 1.5 * Math.tanh(u / 150)
    else if (l.form !== 'level') {
      const v = x * this.way[1] - z * this.way[0], q = l.form === 'bank' ? u : l.form === 'spur' ? (u > 0 ? Math.hypot(u, v) : Math.abs(v)) : Math.hypot(x, z)
      h = -l.height * (ease((q - l.from) / l.run) - ease(-l.from / l.run))
    }
    if (l.rolling) h += l.rolling * (wave(x / 47, z / 47) * 0.7 + wave(x / 19 + 9, z / 19 + 5) * 0.3 - wave(0, 0) * 0.7 - wave(9, 5) * 0.3)
    return h - l.floor
  }
  /** What was raised or dug here by hand, drawn smoothly between the spots of the grid. */
  hand(x: number, z: number) {
    const a = (x + HALF) / CELL, b = (z + HALF) / CELL; if (a < 1 || b < 1 || a >= SIDE - 2 || b >= SIDE - 2) return 0
    const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, m = this.moved, row = (k: number) => { const o = (j + k) * SIDE + i; return cubic(m[o - 1], m[o], m[o + 1], m[o + 2], u) }
    return cubic(row(-1), row(0), row(1), row(2), v)
  }
  /** How far out the land can be walked. */
  get ends() { return this.real ? WIDE - 300 : HALF }
  natural(x: number, z: number) { return this.found(x, z) + this.hand(x, z) }
  /** How far a spot lies outside the edge of the platform; less than 0 upon it. */
  off(x: number, z: number) {
    const o = this.outline, n = o.length; let best = Infinity, within = false
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, az] = o[j], [bx, bz] = o[i], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), ex = x - ax - ux * t, ez = z - az - uz * t, d = ex * ex + ez * ez
      if (d < best) best = d
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within
    }
    return within ? -Math.sqrt(best) : Math.sqrt(best)
  }
  /** Holds the land to what the church needs: dug back in a bank where it is too high, heaped up where the church stands on earth. */
  hold(land: number, off: number) {
    // A real hill beyond the builders' reach is left as it is.
    const out = Math.max(0, off - this.land.apron), past = out * this.bank + (this.real ? Math.max(0, out - 40) ** 2 * 0.05 : 0), top = -KERB + past
    return Math.max(this.land.edge === 'earth' ? -KERB - past : -Infinity, Math.min(top, land))
  }
  /** The ground as it lies when the work is done, without its steps. Under the platform it is what the platform hides. */
  earth(x: number, z: number, off = this.far(x, z)) { return this.hold(this.natural(x, z), off) }
  /** Far from the church the exact distance does not matter, unless a bank could reach that far. */
  private far(x: number, z: number) { const [x0, x1, z0, z1] = this.reach, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); return d > 150 ? d : this.off(x, z) }
  outside(x: number, z: number) { const [x0, x1, z0, z1] = this.reach; return x < x0 || x > x1 || z < z0 || z > z1 || this.off(x, z) > 0 }
  /** What feet stand on, outside the walls: earth, steps or paving. */
  height(x: number, z: number) { const o = this.far(x, z); return o <= 0 ? 0 : Math.max(this.earth(x, z, o), this.tread(x, z)) }
  private tread(x: number, z: number) {
    for (const f of this.flights) {
      const s = (x - f.x) * f.dx + (z - f.z) * f.dz; if (s < f.start || s > f.end || Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx) > f.half) continue
      for (const t of f.treads) if (s < t.s1) return t.y
    }
    return -Infinity
  }
  /** Whether someone may go this way: not over an edge, not up a cliff, and not into the foot of the platform. */
  passable(x0: number, z0: number, x1: number, z1: number) {
    const o0 = this.far(x0, z0), o1 = this.far(x1, z1); if (o0 <= -1 && o1 <= -1) return true
    if (Math.hypot(x1, z1) > this.ends - 5) return Math.hypot(x1, z1) < Math.hypot(x0, z0)
    const h = this.height(x0, z0), long = Math.hypot(x1 - x0, z1 - z0) || 1, k = 0.5 / long, next = this.height(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k)
    return Math.abs(next - h) < 0.5 * 1.2 + 0.18 && Math.abs(this.height(x1, z1) - h) < 0.34 && (o1 <= 0 || h > -0.6 || o1 > (h < -3 ? 1.05 : 0.25) - h * BATTER || o1 > o0 || this.tread(x1, z1) > -Infinity)
  }
  /** Lays the steps again after the ground about them has changed. */
  lay() {
    const l = this.plan, zw = this.outline[0][1], xs = Math.max(...this.outline.map(p => p[0]))
    this.flights = [this.flight('west', 0, zw, 0, 1, l.g.a + 1.5), this.flight('south', xs, 0, 1, 0, l.g.a * 0.75), this.flight('north', -xs, 0, -1, 0, l.g.a * 0.75)].filter(f => !!f)
  }
  /** Doors left without a way down, because the ground is too far below them. */
  stranded: string[] = []
  private flight(id: string, x: number, z: number, dx: number, dz: number, half: number): Flight | null {
    this.stranded = this.stranded.filter(s => s !== id)
    /** The lowest ground across the width of the steps. */
    const low = (s: number) => { let h = Infinity; for (let i = -4; i <= 4; i++) { const w = (i / 4) * half, a = x + dx * s + dz * w, b = z + dz * s - dx * w; h = Math.min(h, this.hold(this.natural(a, b), s)) } return h }
    const most = this.land.apron + 1; let start = 0
    while (low(start + 0.3) > -0.3 && start < most) start += 0.3
    if (start >= most) return null
    const treads: Flight['treads'] = []; let s = start, y = start ? Math.max(-KERB, low(start)) : PAVING
    for (let i = 1; i <= MANY; i++) {
      const long = i % RUN ? TREAD : REST; y -= RISE; treads.push({ s0: s, s1: s + long, y }); s += long
      if (low(s) >= y - 0.02) return { id, x, z, dx, dz, half, start, end: s, treads }
    }
    this.stranded.push(id); return null
  }
  /** How far the ground lies below the floor along the edge: the least and the most. */
  drop() { let least = Infinity, most = 0; walk(this.outline, 2, (x, z) => { const d = -this.hold(this.natural(x, z), 0); least = Math.min(least, d); most = Math.max(most, d) }); return { least, most } }
}

/** Goes along a closed line in paces no longer than `pace`. */
export function walk(o: P2[], pace: number, at: (x: number, z: number, edge: number) => void) {
  for (let i = 0; i < o.length; i++) { const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / pace)); for (let k = 0; k < n; k++) at(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, i) }
}
const cubic = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
/** Soft hills and hollows between -1 and 1, the same each time. */
function wave(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = ease(x - i), v = ease(z - j), r = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }
  const top = r(i, j) + (r(i + 1, j) - r(i, j)) * u, low = r(i, j + 1) + (r(i + 1, j + 1) - r(i, j + 1)) * u
  return top + (low - top) * v
}

/** Where a line of sight first meets the ground. */
export function strike(s: Site, from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, most = 900): P2 | null {
  const gap = (t: number) => from.y + dir.y * t - s.height(from.x + dir.x * t, from.z + dir.z * t); let t0 = 0
  if (gap(0) < 0) return null
  for (let t = 1.5; t < most; t += Math.max(1, Math.min(8, gap(t) * 0.35))) {
    if (gap(t) < 0) { let a = t0, b = t; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (gap(m) < 0) b = m; else a = m } return [from.x + dir.x * b, from.z + dir.z * b] }
    t0 = t
  }
  return null
}
