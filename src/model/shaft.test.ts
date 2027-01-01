import { expect, test } from 'vitest'
import { buildBay } from '../build/bay'
import { analyse } from '../structure/analyse'
import { DEFAULT, type BayDesign } from './params'
import { areaAt, clearAt, coreIn, courses, cutAt, isPlain, meanArea, radiusAt, strips } from './shaft'

const column: BayDesign = { ...DEFAULT, pierShafts: 0 }, changing = { ...column, pierTop: 80, flutesFoot: 8, flutesTop: 16 }
const pier = (d: BayDesign) => analyse(d).checks.find(c => c.part === 'pier')!
/** Flutes met on a walk round the core. */
const count = (d: BayDesign, t: number) => { const c = coreIn(d), n = 2880, r = Array.from({ length: n }, (_, i) => cutAt(c, t, ((i + 0.5) / n) * Math.PI * 2)); return r.filter((v, i) => v > 1e-4 && v > r[(i + n - 1) % n] && v >= r[(i + 1) % n]).length }

test('a straight round pier is what it always was', () => {
  const c = coreIn(DEFAULT); expect(isPlain(c)).toBe(true); expect(clearAt(c, 0.5)).toBe(2 * c.foot); expect(meanArea(c)).toBeCloseTo(Math.PI * c.foot ** 2, 12)
})
test('the count at the foot gives way to the count at the top', () => {
  expect(count(changing, 0.1)).toBe(8); expect(count(changing, 0.9)).toBe(16)
  expect(count({ ...changing, flutesTop: 0 }, 0.1)).toBe(8); expect(count({ ...changing, flutesTop: 0 }, 0.9)).toBe(0); expect(count({ ...changing, flutesFoot: 0 }, 0.1)).toBe(0)
  const c = coreIn(changing); let last = cutAt(c, 0, 0.3); for (let i = 1; i <= 200; i++) { const v = cutAt(c, i / 200, 0.3); expect(Math.abs(v - last)).toBeLessThan(0.01); last = v }
})
test('the flutes run out before the base and the capital', () => { const c = coreIn(changing), rows = courses(c, 8); for (const r of [rows[0], rows.at(-1)!]) expect(cutAt(c, r.t, 0.3, r.ends)).toBeCloseTo(0, 9); for (let i = 1; i < rows.length; i++) expect(rows[i].t).toBeGreaterThan(rows[i - 1].t) })
test('the checks follow the stone that is there', () => {
  const c = coreIn(changing); expect(areaAt(c, 1)).toBeLessThan(Math.PI * radiusAt(c, 1) ** 2); expect(areaAt(c, 1)).toBeLessThan(areaAt(c, 0))
  expect(pier({ ...column, pierTop: 60 }).safety).toBeLessThan(pier(column).safety); expect(pier({ ...column, flutesFoot: 12, flutesTop: 12, fluteDepth: 1 }).safety).toBeLessThan(pier(column).safety)
  expect(pier({ ...column, pierDiameter: 3, pierTop: 50 }).fix).toContain('wider at the top')
  for (const pierCore of ['concrete', 'steel', 'tendons'] as const) expect(pier({ ...changing, pierCore }).safety, pierCore).toBeLessThanOrEqual(pier({ ...column, pierCore }).safety)
})
test('what is carved faces outwards and stands as wide as it is weighed', () => {
  for (const d of [changing, { ...DEFAULT, pierTop: 120, flutesFoot: 7, flutesTop: 12 }, { ...column, pierTop: 50, flutesFoot: 1, flutesTop: 32 }]) {
    const b = buildBay(d), g = b.dims, p = b.frame.find(q => q.part === 'pier' && q.finish === 'dressed')!.geometry, P = p.attributes.position.array, N = p.attributes.normal.array, I = p.index!.array
    let right = 0, all = 0
    for (let t = 0; t < I.length; t += 3) { const [a, q, r] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(k => P[q + k] - P[a + k]), v = [0, 1, 2].map(k => P[r + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-7) continue; all++; if (n[0] * N[a] + n[1] * N[a + 1] + n[2] * N[a + 2] > 0) right++ }
    expect(right / all).toBeGreaterThan(0.999); expect(strips(coreIn(d)).length).toBeGreaterThan(0)
    const near = [0, 0.5, 1].map(t => radiusAt(coreIn(d), t)); expect(Math.max(...near)).toBeLessThan(g.L)
  }
})
