import { describe, expect, it } from 'vitest'
import { analyseModern, buildModern, MODERN, MODERN_PRESETS, works, type ModernDesign } from '.'
import { solver, type Bar, type V3 } from './frame'
import { bendingLimit, cage, heft, lattice, margin, props, shearLimit, strut, type Cut } from './section'
import { partOfKind } from '../build/stone'

const preset = (id: string) => MODERN_PRESETS.find(p => p.id === id)!.design
const safety = (d: ModernDesign) => Object.fromEntries(analyseModern(d).checks.map(c => [c.part, c.safety]))

/** Builds every tube of a straight truss, stands it up, and pushes its top sideways. */
function whole(c: Cut, high: number) {
  const n = Math.round(high / c.panel!), step = high / n, k = c.tubes!, half = (c.d - c.tube!) / 2, side = (c.b - c.tube!) / 2, nodes: V3[] = [], bars: Bar[] = [], held = new Set<number>()
  const pipe = (d: number) => ({ E: 210e9, A: (Math.PI / 4) * d * d * 0.19, I: (Math.PI / 64) * d ** 4 * (1 - 0.9 ** 4) })
  for (let i = 0; i <= n; i++) for (let j = 0; j < k; j++) {
    const t = ((j + 0.5) / k) * 2 * Math.PI
    nodes.push(c.shape === 'cage' ? [Math.cos(t) * half, i * step, Math.sin(t) * half] : [half * (j === 0 || j === 1 ? 1 : -1), i * step, side * (j === 0 || j === 3 ? 1 : -1)])
    if (!i) for (let f = 0; f < 6; f++) held.add(j * 6 + f)
  }
  const main: number[] = []
  for (let i = 1; i <= n; i++) for (let j = 0; j < k; j++) {
    const a = (i - 1) * k, b = i * k, q = (j + 1) % k, even = (i + j) % 2
    main.push(bars.length); bars.push({ a: a + j, b: b + j, ...pipe(c.tube!) }, { a: b + j, b: b + q, ...pipe(c.tube! / 2) }, { a: a + (even ? j : q), b: b + (even ? q : j), ...pipe(c.tube! / 2) })
  }
  const load = new Float64Array(nodes.length * 6)
  for (let j = 0; j < k; j++) load[(n * k + j) * 6] = 1e6 / k
  const r = solver({ nodes, bars, held }).load(load)
  return { move: r.u[n * k * 6], pull: Math.max(...main.map(i => Math.abs(r.bars[i].N))), brace: Math.max(...bars.flatMap((_, i) => (i % 3 === 2 && i > 3 * k && i < bars.length - 3 * k ? [Math.abs(r.bars[i].N)] : []))) }
}

describe('open steelwork', () => {
  for (const [name, c] of [['an arch truss', lattice(4, 2.4, 0.4)], ['a spire', cage(20, 12, 0.6)]] as const) it(`treats ${name} as one member, and agrees with the same truss solved tube by tube`, () => {
    const high = c.d * 8, real = whole(c, high), beam = (1e6 * high ** 3) / (3 * 210e9 * props(c).I)
    expect(real.move / beam).toBeGreaterThan(0.8); expect(real.move / beam).toBeLessThan(1.2)
    // The force in the hardest worked tube, against the one that the section's limit takes for granted.
    const M = 1e6 * high, m = MODERN.steelS355, share = (strut(c.tube!, c.panel!, m) * M) / bendingLimit(c, m)(0)
    expect(real.pull / share).toBeGreaterThan(0.8); expect(real.pull / share).toBeLessThan(1.1)
    // And in the hardest worked brace.
    const w = c.shape === 'cage' ? c.d * Math.sin(Math.PI / 12) : c.d, brace = (1e6 / shearLimit(c, m)) * strut(c.tube! / 2, Math.hypot(w, c.panel!), m)
    expect(real.brace / brace).toBeLessThan(1.02)
  })
  it('weighs the braces, and lets a longer tube carry less', () => {
    const c = lattice(4, 2.4, 0.4)
    expect(heft(c)).toBeGreaterThan(props(c).A * 1.2); expect(heft(c)).toBeLessThan(props(c).A * 3)
    expect(strut(0.4, 20, MODERN.steelS355)).toBeLessThan(0.6 * strut(0.4, 2, MODERN.steelS355))
    expect(margin(c, MODERN.steelS355, 0, 1e30)).toBeLessThan(0.01)
  })
  it('spans what plain stone cannot, at under half the weight of concrete', () => {
    const steel = preset('light'), a = analyseModern(steel), stone = safety({ ...steel, archMaterial: 'limestone', archWall: 0, prestress: 0 }), cast = analyseModern({ ...steel, archMaterial: 'concreteC80', archFoot: 7, archCrown: 4, archWall: 0.5 })
    expect(a.status).toBe('stands'); expect(stone.arch).toBeLessThan(1.5); expect(a.figures.bayMass).toBeLessThan(0.5 * cast.figures.bayMass)
  })
  it('breaks when its tubes are starved', () => { expect(safety({ ...preset('light'), archTube: 0.1 }).arch).toBeLessThan(1); expect(safety({ ...preset('steel'), towerTube: 0.15 }).tower).toBeLessThan(1) })
})

describe('precast ornament', () => {
  it('carries nothing: without it every other part is exactly as safe', () => {
    for (const id of ['gothic', 'steel', 'sagrada']) {
      const { ornament: _, ...dressed } = safety({ ...preset(id), ornament: 'gothic' })
      expect(dressed).toEqual(safety({ ...preset(id), ornament: 'none' }))
    }
  })
  it('stands by itself in the gale', () => { expect(safety(preset('gothic')).ornament).toBeGreaterThan(1.5); expect(safety(preset('steel')).ornament).toBeGreaterThan(1.5) })
  it('leaves the shape when it is left off, and keeps clear of the aisle', () => {
    const parts = (d: ModernDesign) => new Set(buildModern(d).sets.flatMap(s => [...s.stone.kind].map(partOfKind)))
    expect(parts(preset('gothic')).has('buttress')).toBe(true); expect(parts({ ...preset('gothic'), ornament: 'none' }).has('buttress')).toBe(false)
  })
  it('is counted apart, so that its cost in time is plain', () => {
    const full = works(preset('gothic')), bare = works({ ...preset('gothic'), ornament: 'none' })
    expect(full.weeks - bare.weeks).toBeCloseTo(full.ornamentWeeks); expect(full.ornamentWeeks).toBeLessThan(0.2 * full.weeks)
  })
})

it('counts the work of every ready design', () => {
  for (const p of MODERN_PRESETS) {
    const w = works(p.design)
    expect(w.weeks).toBeGreaterThan(1); expect(w.weeks).toBeLessThan(150)
    for (const b of w.batches) { expect(b.shapes).toBeLessThanOrEqual(b.count); expect(b.tonnes / b.count, `${p.id} ${b.name}`).toBeLessThan(27) }
  }
  // Twelve panels to a ring, as on the real tower.
  expect(works(preset('sagrada')).batches.find(b => b.name === 'Tower panels')!.count % 12).toBe(0)
})
