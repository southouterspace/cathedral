import { describe, expect, it } from 'vitest'
import { Pieces } from '../build/pieces'
import { openChurch } from '../craft/church'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { SEATING_DEFAULT } from '../seating/design'
import { sanctuary } from './build'
import { checkSanctuary, stoneOf } from './check'
import { PICKS, readSanctuary, SANCTUARY_DEFAULT, schemeOf, SCHEMES, SPAN, type SanctuaryDesign } from './design'
import { commission, WISH, type Wish } from './guide/commission'
import { LESSONS, WORDS } from './guide/lessons'
import { arrange, suited } from './layout'
import { platformOf } from './place'

const churches = [DEFAULT, ...PRESETS.map(p => p.design)], judge = (s: SanctuaryDesign, d: BayDesign) => { const l = lay(d), q = arrange(s, d, l); return { q, l, found: checkSanctuary(s, q, d) } }
const state = (s: Partial<SanctuaryDesign>, id: string, d = DEFAULT) => judge({ ...SANCTUARY_DEFAULT, ...s }, d).found.find(f => f.id === id)!

describe('the sanctuary', () => {
  it('reads damaged files without harm', () => {
    expect(readSanctuary(null)).toEqual(SANCTUARY_DEFAULT); expect(readSanctuary(JSON.parse(JSON.stringify(SCHEMES[4].design)))).toEqual(SCHEMES[4].design)
    expect(readSanctuary({ form: 'sofa', wide: 99, high: NaN, lamps: 2.6, lent: 'yes' })).toMatchObject({ form: 'arches', wide: SPAN.wide[1], high: 1, lamps: 3, lent: 'yes' })
  })
  it('starts from schemes that fit every church we begin with', () => {
    for (const d of churches) for (const c of SCHEMES) { const e = { ...d, ...c.church, seating: SEATING_DEFAULT }, s = suited(c.design, e, lay(e)), { found } = judge(s, e); expect(found.filter(f => f.state === 'fails'), `${c.id} ${d.naveSpan}`).toEqual([]) }
    for (const c of SCHEMES) { expect(readSanctuary(c.design)).toEqual(c.design); expect(schemeOf(c.design, c.church.altarSteps, c.church.altarCandles)).toBe(c) }
  })
  it('leaves the altar where it was in a church without one', () => { const l = lay(DEFAULT); expect(platformOf(DEFAULT, l.east, l.g.a).z).toBeCloseTo(-l.east + l.g.a * 0.12) })
  it('says what the Mass would miss, and how to mend it', () => {
    expect(state({ before: 0.7 }, 'priest').state).toBe('fails'); expect(state({}, 'steps', { ...DEFAULT, altarSteps: 4 }).fix?.church).toEqual({ altarSteps: 5 }); expect(state({ high: 0.86 }, 'table').state).toBe('risk'); expect(state({ lamps: 2 }, 'lamps').fix?.patch).toEqual({ lamps: 3 })
    expect(state({}, 'sight', { ...DEFAULT, choirScreen: 'screen' }).state).toBe('risk'); expect(state({ people: 'yes' }, 'sight', { ...DEFAULT, choirScreen: 'screen' }).state).toBe('stands')
    const far = { ...SANCTUARY_DEFAULT, forward: 9 }, bad = judge(far, DEFAULT).found.find(f => f.id === 'room')!; expect(bad.state).toBe('fails'); expect(judge({ ...far, ...bad.fix!.patch }, DEFAULT).found.find(f => f.id === 'room')!.state).toBe('stands')
  })
  it('weighs the slab: thinner and wider is weaker, and the sum is the one in the books', () => {
    const on = (p: Partial<SanctuaryDesign>) => stoneOf({ ...SANCTUARY_DEFAULT, form: 'columns', stone: 'marble', ...p }).margin
    expect(on({ slab: 0.1 })).toBeLessThan(on({ slab: 0.2 })); expect(on({ columns: 2 })).toBeLessThan(on({ columns: 4 }))
    // Span 2.8 m, 1 m deep and 0.2 m thick: wL²/8 + PL/4 over bd²/6.
    const w = 0.2 * 2700 * 9.81, M = (w * 2.8 ** 2) / 8 + (1600 * 2.8) / 4; expect(on({ wide: 3.2, deep: 1, slab: 0.2, columns: 2 })).toBeCloseTo(6.9e6 / (M / (0.04 / 6)), 5)
  })
  it('builds every choice in sound stone, on the floor and inside the church', () => {
    const d = DEFAULT, l = lay(d), all = [...SCHEMES.map(s => s.design), ...Object.entries(PICKS).flatMap(([k, v]) => v.map(x => ({ ...SANCTUARY_DEFAULT, [k]: x }) as SanctuaryDesign))]
    for (const s of all) for (const coarse of [false, true]) {
      const y = { d: { ...d, sanctuary: s }, l, p: new Pieces(), coarse, niches: [], hung: false }, made = sanctuary(y), pieces = y.p.build(); expect(pieces.length).toBeGreaterThan(0); expect(made.steps.length).toBeGreaterThan(2)
      for (const { geometry } of pieces) { const a = geometry.getAttribute('position').array, n = geometry.getAttribute('normal').array; let bad = 0, low = 9, side = 0; for (let i = 0; i < a.length; i += 3) { if (!Number.isFinite(a[i] + a[i + 1] + a[i + 2]) || Math.hypot(n[i], n[i + 1], n[i + 2]) < 0.5) bad++; low = Math.min(low, a[i + 1]); side = Math.max(side, Math.abs(a[i])) } expect(bad, JSON.stringify(s)).toBe(0); expect(low).toBeGreaterThan(-0.05); expect(side).toBeLessThan(l.g.a) }
    }
  })
  it('turns every set of answers in the guide into an altar where Mass can be said', () => {
    const l = lay(DEFAULT), each = { age: ['gothic', 'trent', 'missal'], body: ['saints', 'cloth', 'columns'], honour: ['curtains', 'canopy', 'picture', 'light'], kept: ['hung', 'tabernacle', 'tower', 'chapel'], people: ['far', 'altar', 'rail'] } as const
    for (const age of each.age) for (const body of each.body) for (const honour of each.honour) for (const k of each.kept) for (const people of each.people) { const w: Wish = { ...WISH, age, body, honour, kept: k, people }, c = commission(w, DEFAULT), d = { ...DEFAULT, ...c.church }, s = suited(c.design, d, l); expect(checkSanctuary(s, arrange(s, d, l), d).filter(f => f.state === 'fails'), JSON.stringify(w)).toEqual([]); expect(readSanctuary(s)).toEqual(s) }
    for (const t of [...LESSONS.flatMap(p => [p.title, p.line, ...p.more]), ...WORDS.flat()]) expect(t).not.toMatch(/['"—]/)
  })
  it('gives an agent the same altar and the same judgement', () => {
    const shop = openChurch(), did = shop.act([{ tool: 'sanctuary', action: 'begin', model: 'rome' }, { tool: 'sanctuary', action: 'set', values: { overHigh: 6, lamps: 4 } }]); expect(did.ok, did.error).toBe(true)
    expect(shop.now().sanctuary).toEqual({ ...SCHEMES.find(s => s.id === 'rome')!.design, overHigh: 6, lamps: 4 }); expect(JSON.stringify(shop.look({ tool: 'sanctuary' }))).toContain('even number')
  })
})
