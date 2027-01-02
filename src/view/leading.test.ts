import { describe, expect, test } from 'vitest'
import '../craft/paint'
import { begin } from '../craft/church'
import { raise } from '../craft/furnish'
import { roomIn } from '../model/glazing'
import { writeTracery } from '../tracery/design'
import { STARTS } from '../tracery/library'
import { planDrawn } from '../tracery/plan'
import { paintWindow } from './glass'
import { clearOf, evenly, inside, mirrored, axisOf, pointsOf, raysOf, roundsOf } from './leading'

const built = raise(begin()), least = () => 0.05
describe('the rounds of a light', () => {
  test.each(STARTS.map(s => s.id))('keep clear of the stone and of each other in %s', id => {
    const plan = planDrawn(20, 5.75, writeTracery(STARTS.find(s => s.id === id)!.design))!
    for (const h of plan.holes) {
      const { middle, lobes } = roundsOf(h, 0.02, [0, plan.spring], least), all = [middle, ...lobes].filter(d => d.r > 0)
      for (const [i, d] of all.entries()) { expect(inside(d.x, d.y, h)).toBe(true); expect(clearOf(d.x, d.y, h)).toBeGreaterThan(d.r); for (const e of all.slice(i + 1)) expect(Math.hypot(d.x - e.x, d.y - e.y)).toBeGreaterThan(d.r + e.r - 1e-6) }
    }
  })
  test('stand alike on both sides where the stone is alike', () => {
    const heart = Array.from({ length: 80 }, (_, i): [number, number] => { const a = (i / 80) * Math.PI * 2; return [1.6 * Math.sin(a) ** 3, 1.3 * Math.cos(a) - 0.5 * Math.cos(2 * a) - 0.2 * Math.cos(3 * a)] }), axis = axisOf(heart, [0, -9])!, { lobes } = roundsOf(heart, 0.02, [0, -9], least)
    expect(lobes.length).toBeGreaterThan(1)
    for (const d of lobes) { const [x, y] = mirrored(d.x, d.y, axis); expect(lobes.some(e => Math.hypot(e.x - x, e.y - y) < 0.03)).toBe(true) }
  })
})
test('a lead runs to every point of the stone', () => {
  const four = Array.from({ length: 96 }, (_, i): [number, number] => { const a = (i / 96) * Math.PI * 2, r = 0.5 + 0.5 * Math.abs(Math.sin(2 * a)); return [r * Math.cos(a), r * Math.sin(a)] }), o = evenly(four, 0.02), rays = raysOf({ x: 0, y: 0, r: 0.45 }, o, pointsOf(o, 0.05), 0.2)
  for (const a of [0, 1, 2, 3].map(k => (k * Math.PI) / 2)) expect(Math.min(...rays.map(b => Math.abs(Math.sin((a - b) / 2))))).toBeLessThan(0.03)
})
test.each(['cobalt', 'ruby', 'grisaille'] as const)('every opening in %s is edged with lead and lets in light', kind => {
  const plan = built.b.windows.aisle, up = paintWindow(plan, kind, 7, Array(roomIn(plan)).fill('majesty')), n = Math.sqrt(up.length / 4), high = plan.spring + plan.rise - plan.sill
  const light = (x: number, y: number) => { const i = (Math.min(n - 1, Math.max(0, Math.floor(((y - plan.sill) / high) * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(((x + plan.half) / (2 * plan.half)) * n)))) * 4; return up[i] + up[i + 1] + up[i + 2] }, mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  for (const h of plan.holes) {
    const xs = h.map(p => p[0]), ys = h.map(p => p[1]), within: number[] = []; for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) { const x = Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 30, y = Math.min(...ys) + ((Math.max(...ys) - Math.min(...ys)) * j) / 30; if (inside(x, y, h)) within.push(light(x, y)) }
    const o = evenly(h, 0.02), edge = o.map(([x, y], i) => { const a = o.at(i - 1)!, b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return light(x - ((b[1] - a[1]) / l) * 0.006, y + ((b[0] - a[0]) / l) * 0.006) })
    expect(mean(edge)).toBeLessThan(mean(within) * 0.5)
  }
})
