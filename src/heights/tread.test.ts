import { expect, it } from 'vitest'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { arrives, ascend, ascentOf } from './ascent'
import { HEIGHTS_DEFAULT } from './design'
import { tread, type Tread } from './tread'

const made = (d: BayDesign) => { const all = { ...d, heights: HEIGHTS_DEFAULT }; return { s: packShape(all, 'church', 1), floor: packDouble(all, 'church', 1).ground } }

it.each([['ad quadratum', DEFAULT], ...PRESETS.slice(1).map(p => [p.name, p.design])] as [string, BayDesign][])('someone on foot can follow the whole climb: %s', (_, d) => {
  const { s, floor } = made(d), points = s.upper!.climb!.points
  let at: Tread = { x: points[0][0], y: 0, z: points[0][2], turn: 0, dark: false }; let lost = ''
  points.forEach((p, i) => {
    if (lost) return
    // Walks towards each point as a hand on the keys would, a short pace at a time.
    for (let n = 0; n < 3000; n++) { const dx = p[0] - at.x, dz = p[2] - at.z, l = Math.hypot(dx, dz); if (l < 0.12) break; const go = Math.min(0.06, l); at = tread(s, floor, at, (dx / l) * go, (dz / l) * go) }
    if (Math.hypot(p[0] - at.x, p[2] - at.z) > 0.3 || Math.abs(p[1] - at.y) > 0.45) lost = `point ${i} of ${points.length} at ${p.map(v => v.toFixed(2))}, stuck at ${[at.x, at.y, at.z].map(v => v.toFixed(2))}`
  })
  expect(lost).toBe('')
}, 60000)

it('nobody falls from a ledge, and nobody comes up through the floor', () => {
  const { s, floor } = made(DEFAULT), list = s.upper!.ways.filter(w => w.k === 'strip' && w.a[1] > 5)
  for (const w of list.slice(0, 60)) if (w.k === 'strip') for (let a = 0; a < 6.2; a += 0.8) {
    let at: Tread = { x: w.a[0], y: w.a[1], z: w.a[2], turn: 0, dark: false }
    for (let i = 0; i < 20; i++) { const q = tread(s, floor, at, Math.cos(a) * 0.1, Math.sin(a) * 0.1); expect(Math.abs(q.y - at.y)).toBeLessThan(0.4); at = q }
  }
  let low: Tread = { x: 0, y: 0, z: 10, turn: 0, dark: false }; for (let i = 0; i < 200; i++) low = tread(s, floor, low, 0.02, -0.1)
  expect(low.y).toBeLessThan(1.5)
}, 60000)

it('the guided climb never jumps, and stops where it says', () => {
  const s = packShape({ ...DEFAULT, heights: HEIGHTS_DEFAULT }, 'church', 1), a = ascentOf(s)!; let was = ascend(a, 0), worst = 0, spin = 0
  for (let t = 0.05; t < a.long; t += 0.05) { const p = ascend(a, t); worst = Math.max(worst, Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z)); spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw)))); was = p }
  expect(worst).toBeLessThan(0.15); expect(spin).toBeLessThan(0.16)
  a.climb.stops.forEach((q, i) => { const p = ascend(a, arrives(a, i) + 0.1), at = a.climb.points[q.at]; expect(Math.hypot(p.x - at[0], p.y - at[1], p.z - at[2])).toBeLessThan(0.02); expect(p.stop).toBe(i) })
  expect(a.long).toBeLessThan(600)
  console.log('climb', a.long.toFixed(0), a.climb.stops.map(x => x.id).join(' '))
}, 60000)
