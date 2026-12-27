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
  const key = (x: number, y: number, z: number) => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`, want = new Set<string>()
  for (const [x, y, z] of path) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 3; j++) want.add(key(x + i, y + j, z + k))
  const cells = new Map<string, number[][]>()
  for (const [name, p] of Object.entries(s.stone)) for (const at of s.places[name]) {
    const e = placeMatrix(at).elements
    for (let t = 0; t < p.idx.length; t += 3) {
      const v: number[] = []
      for (let k = 0; k < 3; k++) { const i = p.idx[t + k] * 3, x = p.pos[i], z = p.pos[i + 2]; v.push(e[0] * x + e[8] * z + e[12], p.pos[i + 1], e[2] * x + e[10] * z + e[14]) }
      const lo = [0, 1, 2].map(a => Math.floor(Math.min(v[a], v[a + 3], v[a + 6]))), hi = [0, 1, 2].map(a => Math.floor(Math.max(v[a], v[a + 3], v[a + 6])))
      const big = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 4000, put = (k: string) => { if (want.has(k)) (cells.get(k) ?? cells.set(k, []).get(k)!).push([...v, Object.keys(s.stone).indexOf(name)]) }
      if (big) for (const k of want) { const [x, y, z] = k.split(',').map(Number); if (x >= lo[0] && x <= hi[0] && y >= lo[1] && y <= hi[1] && z >= lo[2] && z <= hi[2]) put(k) }
      else for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) put(key(x, y, z))
    }
  }
  return (a: Vec3, b: Vec3) => {
    let best = 2, hit: { t: number; set: string } | null = null; const seen = new Set<number[]>(), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.4))
    for (let i = 0; i <= n; i++) for (const t of cells.get(key(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n)) ?? []) {
      if (seen.has(t)) continue; seen.add(t)
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], w = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], h = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]], det = u[0] * h[0] + u[1] * h[1] + u[2] * h[2]
      if (Math.abs(det) < 1e-9) continue
      const o = [a[0] - t[0], a[1] - t[1], a[2] - t[2]], p = (o[0] * h[0] + o[1] * h[1] + o[2] * h[2]) / det; if (p < 0 || p > 1) continue
      const c = [o[1] * u[2] - o[2] * u[1], o[2] * u[0] - o[0] * u[2], o[0] * u[1] - o[1] * u[0]], q = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / det; if (q < 0 || p + q > 1) continue
      const r = (w[0] * c[0] + w[1] * c[1] + w[2] * c[2]) / det; if (r > 0 && r <= 1 && r < best) { best = r; hit = { t: r, set: Object.keys(s.stone)[t[9]] } }
    }
    return hit as { t: number; set: string } | null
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
