import { describe, expect, it } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { analyse } from './analyse'
import { crownFit, loadMoments, thrustRange, type ArchStrip } from './thrust'

const preset = (id: string) => analyse(PRESETS.find(p => p.id === id)!.design)
const check = (a: ReturnType<typeof analyse>, part: string) => a.checks.find(c => c.part === part)!

describe('against known results', () => {
  it('finds the least thickness of a semicircular arch (about 10.7% of the radius)', () => {
    const R = 10, ring = (t: number): ArchStrip => {
      const n = 400, x: number[] = [], lo: number[] = [], hi: number[] = [], w: number[] = []
      for (let i = 0; i < n; i++) {
        const px = ((i + 0.5) / n) * (R + t / 2)
        const o = Math.sqrt((R + t / 2) ** 2 - px * px), q = Math.sqrt(Math.max(0, (R - t / 2) ** 2 - px * px))
        // Past the inner face the line may leave through the springing joint at any height.
        x.push(px); lo.push(px < R - t / 2 ? q : -1e3); hi.push(o); w.push((o - q) * (R / n))
      }
      return { x, lo, hi, M: loadMoments(x, w).M }
    }
    const stands = (t: number) => thrustRange(ring(t), crownFit, R) !== null
    expect(stands(1.12)).toBe(true)
    expect(stands(1.02)).toBe(false)
  })
  it('matches Mark on Chartres: a buttress near 1,000 t and about 100 t of storm wind per bay', () => {
    const { figures } = preset('chartres')
    expect(figures.buttressMass).toBeGreaterThan(850); expect(figures.buttressMass).toBeLessThan(1150)
    expect(figures.windPerBay).toBeGreaterThan(80); expect(figures.windPerBay).toBeLessThan(120)
  })
  it('matches Mark on Beauvais: under 3 MPa in the piers and near 188 t of storm wind', () => {
    const { figures } = preset('beauvais')
    expect(figures.pierStress).toBeGreaterThan(1.8); expect(figures.pierStress).toBeLessThan(3)
    expect(figures.windPerBay).toBeGreaterThan(160); expect(figures.windPerBay).toBeLessThan(210)
  })
  it('stands Chartres up, and gives Beauvais the thinner margin', () => {
    const c = preset('chartres'), b = preset('beauvais')
    expect(c.status).toBe('stands')
    expect(b.safety).toBeLessThan(c.safety * 0.75)
  })
})

describe('behaves like masonry', () => {
  it('drops the wall without flyers', () => expect(check(analyse({ ...DEFAULT, flyerTiers: 0 }), 'wall').status).toBe('fails'))
  it('makes an oak buttress far weaker than a stone one', () =>
    expect(check(analyse({ ...DEFAULT, buttressStone: 'oak' }), 'buttress').safety).toBeLessThan(check(analyse(DEFAULT), 'buttress').safety * 0.6))
  it('fails a thin buttress', () => expect(analyse({ ...DEFAULT, buttressDepth: 4 }).status).toBe('fails'))
  it('fails a thread of a pier', () => expect(check(analyse({ ...DEFAULT, pierDiameter: 1.6, pierShafts: 0 }), 'pier').status).toBe('fails'))
  it('sinks heavy work on clay', () => expect(check(analyse({ ...DEFAULT, soil: 'clay', footingSpread: 1 }), 'ground').status).toBe('fails'))
  it('weakens a vault as its ribs and webs thin', () =>
    expect(check(analyse({ ...DEFAULT, ribDepth: 0.3, webThickness: 0.3 }), 'vault').safety).toBeLessThan(check(analyse(DEFAULT), 'vault').safety * 0.5))
  it('gives the same answer twice', () => expect(analyse(DEFAULT)).toEqual(analyse(DEFAULT)))
})
