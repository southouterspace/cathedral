import { expect, it } from 'vitest'
import { packShape, placeMatrix, type Shape } from '../build/pack'
import type { Vec3 } from '../build/mesh'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { HEIGHTS_DEFAULT } from './design'
import { stopAt } from './walk'
import { buildOrgan, packOrgan } from '../organ/build'
import { ORGAN_DEFAULT } from '../organ/design'
import { bulkOf, layoutOrgan, settle } from '../organ/layout'

/** The triangles of the building near a path, by the metre of space they pass through. */
function around(s: Shape, path: Vec3[]) {
  // The metres that matter lie in one box round the path. Each has a number there: 0 where nobody passes, else 1 + its place in `cells`.
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (const p of path) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], Math.floor(p[a]) - 2); hi[a] = Math.max(hi[a], Math.floor(p[a]) + (a === 1 ? 4 : 2)) }
  const [X, Y, Z] = lo, nx = hi[0] - X + 1, ny = hi[1] - Y + 1, nz = hi[2] - Z + 1, box = new Int32Array(nx * ny * nz), cells: number[][] = []
  const spot = (x: number, y: number, z: number) => ((x - X) * ny + y - Y) * nz + z - Z
  for (const [x, y, z] of path) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 3; j++) { const o = spot(Math.floor(x + i), Math.floor(y + j), Math.floor(z + k)); if (!box[o]) box[o] = cells.push([]) }
  /** Nine numbers for each triangle kept, and the set it belongs to. */
  const tri: number[] = [], from: number[] = [], sets = Object.keys(s.stone)
  for (const [n, name] of sets.entries()) for (const at of s.places[name]) {
    const e = placeMatrix(at).elements, { pos, idx } = s.stone[name]
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ay = pos[a + 1], by = pos[b + 1], cy = pos[c + 1]
      const y0 = Math.max(Y, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(hi[1], Math.floor(Math.max(ay, by, cy))); if (y0 > y1) continue
      const ax = e[0] * pos[a] + e[8] * pos[a + 2] + e[12], bx = e[0] * pos[b] + e[8] * pos[b + 2] + e[12], cx = e[0] * pos[c] + e[8] * pos[c + 2] + e[12]
      const x0 = Math.max(X, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(hi[0], Math.floor(Math.max(ax, bx, cx))); if (x0 > x1) continue
      const az = e[2] * pos[a] + e[10] * pos[a + 2] + e[14], bz = e[2] * pos[b] + e[10] * pos[b + 2] + e[14], cz = e[2] * pos[c] + e[10] * pos[c + 2] + e[14]
      const z0 = Math.max(Z, Math.floor(Math.min(az, bz, cz))), z1 = Math.min(hi[2], Math.floor(Math.max(az, bz, cz)))
      let id = -1
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const o = box[spot(x, y, z)]; if (!o) continue
        if (id < 0) { id = from.push(n) - 1; tri.push(ax, ay, az, bx, by, bz, cx, cy, cz) }
        cells[o - 1].push(id)
      }
    }
  }
  const T = new Float64Array(tri), seen = new Int32Array(from.length); let turn = 0
  return (a: Vec3, b: Vec3) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.4)); let best = 2, hit = -1; turn++
    for (let i = 0; i <= n; i++) {
      const x = Math.floor(a[0] + (dx * i) / n), y = Math.floor(a[1] + (dy * i) / n), z = Math.floor(a[2] + (dz * i) / n)
      if (x < X || x > hi[0] || y < Y || y > hi[1] || z < Z || z > hi[2]) continue
      const o = box[spot(x, y, z)]; if (!o) continue
      for (const id of cells[o - 1]) {
        if (seen[id] === turn) continue; seen[id] = turn
        const t = id * 9, ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2], wx = T[t + 6] - T[t], wy = T[t + 7] - T[t + 1], wz = T[t + 8] - T[t + 2]
        const hx = dy * wz - dz * wy, hy = dz * wx - dx * wz, hz = dx * wy - dy * wx, det = ux * hx + uy * hy + uz * hz
        if (Math.abs(det) < 1e-9) continue
        const ox = a[0] - T[t], oy = a[1] - T[t + 1], oz = a[2] - T[t + 2], p = (ox * hx + oy * hy + oz * hz) / det; if (p < 0 || p > 1) continue
        const cx = oy * uz - oz * uy, cy = oz * ux - ox * uz, cz = ox * uy - oy * ux, q = (dx * cx + dy * cy + dz * cz) / det; if (q < 0 || p + q > 1) continue
        const r = (wx * cx + wy * cy + wz * cz) / det; if (r > 0 && r <= 1 && r < best) { best = r; hit = from[id] }
      }
    }
    return hit < 0 ? null : { t: best, set: sets[hit] }
  }
}

const CASES = [['ad quadratum', DEFAULT], ['ad quadratum, anticlockwise', DEFAULT, 'anticlockwise'], ...PRESETS.slice(1).map(p => [p.name, p.design])] as [string, BayDesign, 'anticlockwise'?][]
/** Points along a line, a short pace apart. */
const paces = (path: Vec3[], each = 0.3) => { const out: Vec3[] = []; path.forEach((p, i) => { const q = path[i + 1]; if (!q) return out.push(p); const n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / each) || 1; for (let j = 0; j < n; j++) out.push([0, 1, 2].map(k => p[k] + ((q[k] - p[k]) * j) / n) as Vec3) }); return out }

it.each(CASES)('nothing stands in the way, and there is a floor under every step: %s', (name, design, turn = undefined) => {
  const s = packShape({ ...design, heights: { ...HEIGHTS_DEFAULT, ...(turn ? { turn } : {}) } }, 'church', 1), u = s.upper!
  // The guided climb, and then every other way there is, end to end.
  const lines = [paces(u.climb!.points), ...u.ways.flatMap(w => (w.k === 'strip' ? [paces([w.a, w.b], 0.45)] : w.k === 'ring' ? [paces(Array.from({ length: 37 }, (_, i) => { const a = (i / 36) * Math.PI * 2, r = (w.r0 + w.r1) / 2; return [w.x + Math.cos(a) * r, w.y, w.z + Math.sin(a) * r] as Vec3 }))] : []))]
  const cast = around(s, lines.flat()), wrong: string[] = [], say = (what: string, p: Vec3, set?: string) => wrong.push(`${what} at ${p.map(v => v.toFixed(2)).join(' ')}${set ? ` (${set})` : ''}`), up = (v: Vec3, h: number): Vec3 => [v[0], v[1] + h, v[2]]
  for (const fine of lines) fine.forEach((p, i) => {
    const q = fine[i + 1]
    if (q) for (const h of [0.75, 1.3, 1.68]) { const c = cast(up(p, h), up(q, h)); if (c) say(`blocked ${h}`, p, c.set) }
    const f = cast(up(p, 0.6), up(p, -0.5)); if (!f) say('no floor', p); else if (Math.abs(0.6 - f.t * 1.1) > 0.27) say(`floor off by ${(0.6 - f.t * 1.1).toFixed(2)}`, p, f.set)
    const r = cast(up(p, 0.6), up(p, 1.8)); if (r) say(`low ${(0.6 + r.t * 1.2).toFixed(2)}`, p, r.set)
  })
  if (wrong.length) console.log(name, wrong.length, '\n' + wrong.slice(0, 40).join('\n'))
  expect(wrong.length).toBe(0)
}, 120000)

it.each(['west', 'nest', 'choir'] as const)('an organ leaves the ways up clear: %s', place => {
  const d = { ...DEFAULT, heights: HEIGHTS_DEFAULT }, s = packShape(d, 'church', 1), u = s.upper!, organ = settle({ ...ORGAN_DEFAULT(), place }, d), l = layoutOrgan(organ, d, s.plan), ways = stopAt(u.ways, bulkOf(l))
  s.stone = { organ: packOrgan(buildOrgan(organ, l), d) }; s.places = { organ: [{ x: 0, z: 0, turn: 0, id: 'organ' }] }
  const lines = [paces(u.climb!.points), ...ways.flatMap(w => (w.k === 'strip' ? [paces([w.a, w.b], 0.45)] : []))], cast = around(s, lines.flat()), wrong: string[] = []
  for (const fine of lines) fine.forEach((p, i) => { const q = fine[i + 1]; if (q) for (const h of [0.4, 0.75, 1.3, 1.68]) if (cast([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]])) wrong.push(p.map(v => v.toFixed(2)).join(' ')) })
  expect(wrong).toEqual([])
  // Only an organ over the choir arcade stands in a passage, and it stands in one.
  expect(ways.length - u.ways.length).toBe(place === 'choir' ? 1 : 0)
}, 120000)
