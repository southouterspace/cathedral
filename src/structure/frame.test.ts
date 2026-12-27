import { describe, expect, it } from 'vitest'
import { solver, type Frame, type V3 } from './frame'
import { box, margin, props, round } from './section'
import { MODERN } from './hidden.materials'

const E = 210e9, cut = round(0.4, { wall: 0.012 }), { A, I } = props(cut)
/** A straight mast of n pieces, held at its foot. */
const mast = (L: number, n: number, to: (s: number) => V3 = s => [0, s, 0]): Frame => ({
  nodes: Array.from({ length: n + 1 }, (_, i) => to((L * i) / n)), bars: Array.from({ length: n }, (_, i) => ({ a: i, b: i + 1, E, A, I })), held: new Set([0, 1, 2, 3, 4, 5]),
})
const push = (n: number, node: number, axis: number, v: number) => { const p = new Float64Array((n + 1) * 6); p[node * 6 + axis] = v; return p }

describe('the frame against textbook answers', () => {
  it('bends a cantilever by PL³/3EI, whichever way it points', () => {
    for (const to of [(s: number): V3 => [0, s, 0], (s: number): V3 => [0, s * 0.6, s * 0.8]]) {
      const r = solver(mast(10, 6, to)).load(push(6, 6, 0, 1e4))
      expect(r.u[36]).toBeCloseTo((1e4 * 1000) / (3 * E * I), 6); expect(r.bars[0].Ma).toBeCloseTo(1e5, 0); expect(Math.abs(r.bars[0].N)).toBeLessThan(1)
    }
  })
  it('buckles a mast at Euler’s load, π²EI/4L²', () => {
    const s = solver(mast(10, 8)), P = 1e5, euler = (Math.PI ** 2 * E * I) / 400
    expect((s.buckling(s.load(push(8, 8, 1, -P)).bars, 200) * P) / euler).toBeCloseTo(1, 1)
  })
  it('sways a uniform mast at its known frequency', () => {
    const n = 24, L = 10, m = A * 7850, kg = Float64Array.from({ length: n + 1 }, (_, i) => (m * L) / n * (i === n ? 0.5 : 1))
    expect(solver(mast(L, n)).frequency(kg) / ((1.875 ** 2 / (2 * Math.PI)) * Math.sqrt((E * I) / (m * L ** 4)))).toBeCloseTo(1, 1)
  })
})

describe('sections', () => {
  it('follows the EN 1993-1-1 curve b for steel struts', () => {
    const s = round(0.4, { wall: 0.012 }), p = props(s), f = MODERN.steelS355.comp * 1e6
    for (const slender of [0.5, 1, 1.5, 2]) {
      const phi = 0.5 * (1 + 0.34 * (slender - 0.2) + slender ** 2), chi = 1 / (phi + Math.sqrt(phi ** 2 - slender ** 2))
      const L = slender * Math.PI * Math.sqrt((E * p.I) / (p.A * f)), N = p.A * f
      expect(margin(s, MODERN.steelS355, N, 0, 1 / slender ** 2, L) / chi, `slenderness ${slender}`).toBeGreaterThan(0.85) // stocky struts are judged a little harshly, never kindly
      expect(margin(s, MODERN.steelS355, N, 0, 1 / slender ** 2, L) / chi, `slenderness ${slender}`).toBeLessThan(1.1)
    }
  })
  it('lets stone carry thrust until it reaches the edge, and never a pull', () => {
    const s = box(1, 1), m = MODERN.limestone
    expect(margin(s, m, -1e4, 0)).toBe(0)
    expect(margin(s, m, 1e5, 1e5 * 0.51)).toBe(0)
    expect(margin(s, m, 1e5, 1e5 * 0.45)).toBeGreaterThan(1)
    // A force at the quarter point presses on half the block.
    expect(margin(s, m, 1e6, 1e6 * 0.25)).toBeCloseTo((m.comp * 0.5), 0)
  })
  it('lets tendons carry bending that bare stone cannot', () => {
    expect(margin(box(1, 1), MODERN.granite, 0, 5e5)).toBe(0)
    expect(margin(box(1, 1, { squeeze: 3 }), MODERN.granite, 0, 5e5)).toBeGreaterThan(1.5)
  })
  it('gives concrete bending strength only through its bars', () => {
    expect(margin(box(1, 0.5), MODERN.concreteC50, 0, 1e5)).toBe(0)
    // Hand check: As fy z with half the bars pulling, z near 0.8 of the depth.
    const k = margin(box(1, 0.5, { bar: 0.02 }), MODERN.concreteC50, 0, 1e6)
    expect(k).toBeGreaterThan(1); expect(k).toBeLessThan(3.5)
  })
})
