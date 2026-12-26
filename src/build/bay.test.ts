import { describe, expect, it } from 'vitest'
import { PRESETS, DEFAULT, type BayDesign } from '../model/params'
import { buildBay, type Piece } from './bay'
import { SECTIONS } from '../ui/controls'

const variants: [string, BayDesign][] = [
  ...PRESETS.map(p => [p.id, p.design] as [string, BayDesign]),
  ...[1, 2, 3, 4, 6, 8].map(n => [`${n} lights`, { ...DEFAULT, lights: n }] as [string, BayDesign]),
  ['no flyers, no shafts', { ...DEFAULT, flyerTiers: 0, pierShafts: 0 }],
  ['tiny', { ...DEFAULT, naveSpan: 12, aisleSpan: 8, bayLength: 8 }],
  ['huge', { ...DEFAULT, scheme: 'free', naveSpan: 120, aisleSpan: 60, bayLength: 70, vaultHeight: 300, pierDiameter: 20 }],
  ['round arches', { ...DEFAULT, vaultRise: 1, windowRise: 1, arcadeRise: 1, triforiumRise: 1 }],
]

describe('bay geometry', () => {
  it.each(variants)('%s has sound triangles', (_, d) => {
    const bay = buildBay(d)
    for (const p of [...bay.frame, ...bay.panel, ...bay.centre] as Piece[]) {
      const pos = p.geometry.attributes.position.array, nor = p.geometry.attributes.normal.array
      expect(pos.every(Number.isFinite), p.part + p.finish).toBe(true)
      expect(nor.every(Number.isFinite), p.part + p.finish).toBe(true)
      expect(Math.max(...p.geometry.index!.array.slice(0, 5000))).toBeLessThan(pos.length / 3)
    }
  })
  it('faces the vault down into the nave', () => {
    const web = buildBay(DEFAULT).centre.find(p => p.finish === 'web')!.geometry
    const i = web.index!.array, p = web.attributes.position.array, n = web.attributes.normal.array
    // geometric normal of the first triangle agrees with the stored normal, and points down
    const v = (k: number) => [p[i[k] * 3], p[i[k] * 3 + 1], p[i[k] * 3 + 2]]
    let agree = 0, total = 0
    for (let t = 0; t < i.length; t += 3) {
      const [a, b, c] = [v(t), v(t + 1), v(t + 2)], u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k])
      const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      if (Math.hypot(...g) < 1e-6) continue
      total++; if (g[0] * n[i[t] * 3] + g[1] * n[i[t] * 3 + 1] + g[2] * n[i[t] * 3 + 2] > 0) agree++
    }
    expect(agree / total).toBeGreaterThan(0.99)
    expect(n[(8 * 17 + 8) * 3 + 1]).toBeLessThan(0)
  })
})

it('every control can point at what it shapes', () => {
  const traces = buildBay({ ...DEFAULT, scheme: 'free' }).traces, tinted = ['pierStone', 'buttressStone', 'vaultStone', 'scheme', 'figureLow', 'figureMid', 'figureHigh']
  for (const c of SECTIONS.flatMap(s => s.controls)) if (!tinted.includes(c.key)) {
    const t = traces[c.key] ?? []
    expect(t.length, c.key).toBeGreaterThan(0)
    expect(t.every(({ path }) => path.length > 1 && path.flat().every(Number.isFinite)), c.key).toBe(true)
  }
})
