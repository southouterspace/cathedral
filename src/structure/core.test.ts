import { describe, expect, it } from 'vitest'
import { DEFAULT, derive, PRESETS, SOLID, WITHIN, type BayDesign } from '../model/params'
import { AIR, analyse, buttressStages } from './analyse'
import { analyseChurch } from './church'
import { making, massCore, pierCore, wallCore, type Core } from './core'
import { solver, type Bar, type V3 } from './frame'
import { repair } from './repair'
import { margin, props } from './section'

const beauvais = PRESETS.find(p => p.id === 'beauvais')!.design, free = (p: Partial<BayDesign>): BayDesign => ({ ...DEFAULT, scheme: 'free', ...p })
const part = (d: BayDesign, p: string) => analyseChurch(d).checks.find(c => c.part === p)!

/** The same bay as an elastic frame, both sides at once, solved by stiffness: the least margin found in its piers and walls. */
function elastic(d: BayDesign) {
  const g = derive(d), f = analyse(d).figures, nodes: V3[] = [], bars: Bar[] = [], cores: (Core | null)[] = [], held = new Set<number>(), load: number[] = []
  const at = (x: number, y: number) => { nodes.push([x, y, 0]); load.push(0, 0, 0, 0, 0, 0); return nodes.length - 1 }
  const join = (a: number, b: number, c: Core) => { bars.push({ a, b, E: c.mat.E * 1e9 * c.mat.lasting, A: props(c.cut).A, I: props(c.cut).I }); cores.push(c) }
  const wide = Math.max(1.4, g.L * (1 - d.windowWidth) * 0.8), s0 = buttressStages(g)[0], q = 0.5 * AIR * (d.wind / 3.6) ** 2 * 2.9 * g.L
  const sides = [1, -1].map(k => {
    const ys = [0, g.capital / 2, g.capital, g.arcadeTop, g.triTop, g.spring, (g.spring + g.wallTop) / 2, g.wallTop], p = ys.map(y => at(k * g.a, y)), b = [0, g.arcadeTop / 2, g.arcadeTop].map(y => at(k * (g.outer + g.bd / 2), y))
    for (let i = 1; i < ys.length; i++) join(p[i - 1], p[i], ys[i] <= g.capital ? pierCore(d, g.D)! : wallCore(d, g, wide)!)
    for (let i = 1; i < 3; i++) join(b[i - 1], b[i], massCore(d, s0.x1 - s0.x0, g.bw)!)
    bars.push({ a: p[3], b: b[2], E: 1e10, A: 0.25, I: 1e-7 }); cores.push(null)
    for (const n of [p[0], b[0]]) for (let i = 0; i < 6; i++) held.add(n * 6 + i)
    load[p[5] * 6] += k * f.vaultThrust * 1e3
    // Half the load comes in at the springing, the rest down the wall.
    load[p[5] * 6 + 1] -= f.pierLoad * 500; load[p[3] * 6 + 1] -= f.pierLoad * 500
    // The wind blows towards +x: it pushes on one side and pulls on the other.
    const share = k > 0 ? 0.45 : 0.55
    load[p[7] * 6] += (q * share * g.roofRise) / 2; load[p[6] * 6] += (q * share * (g.wallTop - g.triTop)) / 2
    return p
  })
  bars.push({ a: sides[0][7], b: sides[1][7], E: 210e9, A: 0.006, I: 1e-9 }); cores.push(null)
  nodes.forEach((_, i) => { for (const k of [2, 3, 4]) held.add(i * 6 + k) })
  const s = solver({ nodes, bars, held }), r = s.load(Float64Array.from(load)).bars, critical = s.buckling(r, 20)
  return Math.min(...r.map((b, i) => { const c = cores[i]; return c && i % 10 < 7 ? margin(c.cut, c.mat, b.N, Math.max(b.Ma, b.Mb), critical, 0) : 99 }))
}

describe('a core inside the stone', () => {
  it('leaves a church of solid stone exactly as it was judged before', () => {
    expect(analyse({ ...DEFAULT, facing: 1, rebar: 5 })).toEqual(analyse(DEFAULT)); expect({ ...DEFAULT, ...SOLID }).toEqual(DEFAULT)
    expect(analyse(DEFAULT).safety).toBeCloseTo(1.83, 1); expect(analyse(DEFAULT).within).toEqual([])
  })
  it('agrees with an elastic frame solved by stiffness: what the cores are said to carry, they carry', () => {
    for (const d of [{ ...DEFAULT, ...WITHIN }, { ...beauvais, ...WITHIN }, { ...DEFAULT, ...WITHIN, pierCore: 'steel' as const }]) {
      const mine = Math.min(...analyse(d).checks.filter(c => c.part === 'pier' || c.part === 'wall').map(c => c.safety)), its = elastic(d)
      // An elastic frame finds the first bar that yields, which comes before the frame gives way, and not long before.
      expect(its).toBeGreaterThan(1); expect(its / mine).toBeGreaterThan(0.45); expect(its / mine).toBeLessThan(1.6)
    }
  })
  it('stands Beauvais up at its own height and thickness, with its flyers as ornament', () => {
    expect(analyse(beauvais).status).not.toBe('stands'); expect(analyse({ ...beauvais, ...WITHIN }).status).toBe('stands')
  })
  it('makes flyers a matter of taste, but only where something else does their work', () => {
    const kept = analyse({ ...DEFAULT, ...WITHIN }), gone = analyse({ ...DEFAULT, ...WITHIN, flyerTiers: 0 })
    expect(kept.status).toBe('stands'); expect(gone.status).toBe('stands')
    expect(analyse({ ...DEFAULT, flyerCore: 'ornament' }).status).toBe('fails')
    const r = repair({ ...DEFAULT, flyerCore: 'ornament' }); expect(r.sound).toBe(true); expect(r.changed).toContain('flyerCore')
  })
  it('spans and climbs further on the same slender piers', () => {
    for (const p of [{ naveSpan: 100, vaultHeight: 150 }, { naveSpan: 48, vaultHeight: 205 }]) {
      const stone = analyse(free(p)), core = analyse(free({ ...WITHIN, flyerCore: 'concrete', ...p }))
      expect(core.safety).toBeGreaterThan(stone.safety * 1.2); expect(core.status).toBe('stands'); expect(stone.status).not.toBe('stands')
    }
  })
  it('answers to the size, the steel and the wind as it should', () => {
    const d = free({ ...WITHIN, vaultHeight: 200 }), pier = (p: Partial<BayDesign>) => analyse({ ...d, ...p }).checks.find(c => c.part === 'pier')!.safety
    expect(pier({ pierDiameter: 7 })).toBeGreaterThan(pier({})); expect(pier({ rebar: 5 })).toBeGreaterThan(pier({ rebar: 1 })); expect(pier({ wind: 200 })).toBeLessThan(pier({ wind: 60 })); expect(pier({ facing: 1.5 })).toBeLessThan(pier({}))
  })
  it('holds towers, spires and a flèche that stone and oak cannot', () => {
    const tall = { towerHeight: 300, spireHeight: 210, flecheHeight: 220 }
    for (const p of ['tower', 'spire', 'fleche']) { expect(part({ ...DEFAULT, ...tall }, p).safety, p).toBeLessThan(part({ ...DEFAULT, ...WITHIN, ...tall }, p).safety); expect(part({ ...DEFAULT, ...WITHIN, ...tall }, p).status, p).toBe('stands') }
    expect(part({ ...DEFAULT, ...WITHIN, ...tall, towerCore: 'steel' }, 'tower').status).toBe('stands')
    expect(part({ ...DEFAULT, ...WITHIN, towerHeight: 690 }, 'tower').status).toBe('fails')
  })
  it('stands on clay where footings sink', () => {
    const d = { ...DEFAULT, soil: 'clay' as const, footingSpread: 1.2 }
    expect(part(d, 'ground').status).toBe('fails'); expect(part({ ...d, foundation: 'piles' }, 'ground').safety).toBeGreaterThan(part(d, 'ground').safety * 1.5)
  })
  it('asks far less of the quarry, and still something', () => {
    const solid = making(DEFAULT), faced = making({ ...DEFAULT, ...WITHIN })
    expect(solid.core).toBe(0); expect(solid.pieces).toBe(0); expect(faced.stone).toBeLessThan(solid.stone * 0.45); expect(faced.stone).toBeGreaterThan(solid.stone * 0.05); expect(faced.pieces).toBeGreaterThan(20); expect(faced.pieces).toBeLessThan(solid.blocks / 10)
  })
  it('draws every core inside its stone', () => {
    const g = derive(DEFAULT), { within } = analyse({ ...DEFAULT, ...WITHIN })
    for (const p of ['concrete', 'steel', 'pile']) expect(within.some(w => w.kind === p)).toBe(true)
    for (const w of within) { expect(w.points.flat().every(Number.isFinite)).toBe(true); expect(Math.max(...w.points.map(p => p[0]))).toBeLessThanOrEqual(g.outer + g.bd + 0.5) }
  })
})
