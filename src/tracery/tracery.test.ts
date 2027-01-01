import { describe, expect, test } from 'vitest'
import type { P2 } from '../build/mesh'
import { ends } from '../build/front'
import { hubOf, roomIn } from '../model/glazing'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { readDesign } from '../model/store'
import { PLAIN, readTracery, recount, writeTracery, type Stroke, type Tracery } from './design'
import { bendTo, moved, pathOf, snapPoint, snapRadius, strokeAt } from './hand'
import { at, nook, STARTS } from './library'
import { planDrawn } from './plan'
import { solve, turns, within } from './solve'
import { chance, vary } from './vary'

const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const made = (p: Partial<Tracery>): Tracery => ({ ...PLAIN, eye: false, ...p }), round = (c: P2, r: number): Stroke => ({ kind: 'circle', c, r })

describe('a wheel', () => {
  test.each(STARTS.map(s => [s.id, s.design] as const))('%s: its openings fill the rim, nothing hangs loose, and every one of them lies in its own lines', (_, t) => {
    const s = solve(t); expect(s.loose).toHaveLength(0); expect(s.cells.reduce((v, c) => v + area(c.outline), 0) / Math.PI).toBeCloseTo(1, 2)
    for (const c of s.cells) for (const h of c.holes) { expect(area(h)).toBeGreaterThan(0); expect(area(h)).toBeLessThan(area(c.outline)); for (const p of h) { expect(p.every(Number.isFinite)).toBe(true); expect(Math.hypot(...p)).toBeLessThan(1) } }
    expect(s.cells.filter(c => c.holes.length).length).toBeGreaterThan(s.cells.length / 2)
  })
  test.each(STARTS.map(s => [s.id, s.design] as const))('%s: is the same after one turn', (_, t) => {
    const s = solve(t), f = turns(t)[t.way === 'mirror' ? 2 : 1]
    for (const c of s.cells) { const q = f([c.disc.x, c.disc.y]), o = s.cells.find(o => within(q, o.outline)); expect(o?.kin).toBe(c.kin) }
  })
  test('a line that reaches nothing is left out and shown', () => {
    const s = solve(made({ strokes: [{ kind: 'curve', a: at(0, 0.5), b: at(0, 0.6), bend: 0 }] })); expect(s.loose).toHaveLength(6); expect(s.cells).toHaveLength(solve(made({})).cells.length)
    expect(solve(made({ strokes: [round([0, 0], 0.1)] })).loose.length).toBeGreaterThan(0)
  })
  test('rubbing out a piece joins the openings beside it', () => {
    const t = made({ strokes: [round([0, 0], 0.66)] }), whole = solve(t), cut = solve({ ...t, rubbed: [at(0, 0.66)] }); expect(cut.cells.length).toBe(whole.cells.length - 6); expect(cut.rubbed).toHaveLength(6)
  })
  test('an opening takes foils of its own, and so do its copies', () => {
    const s = solve(made({ own: [{ at: at(0, 0.66), foils: 5 }] })), own = s.cells.filter(c => c.own); expect(own).toHaveLength(6); expect(own.every(c => c.cusps === 5)).toBe(true)
  })
  test('circles that touch only the rim still leave the space between them open', () => expect(solve(made({ n: 5, ring: false, strokes: [round([0, 0.7], 0.3)] })).cells.every(c => c.holes.length)).toBe(true))
  test('the nook touches the rim and both its neighbours', () => { for (const n of [3, 6, 12]) { const t = made({ n, strokes: [round(at(180 / n, 1 - nook(n).r), nook(n).r)] }); expect(solve(t).cells.length).toBe(solve(made({ n })).cells.length + 3 * n) } })
})
describe('a saved wheel', () => {
  test('comes back as it was, and a damaged one harms nothing', () => {
    for (const s of STARTS) expect(writeTracery(readTracery(writeTracery(s.design)))).toBe(writeTracery(s.design))
    expect(readTracery('')).toBeNull(); expect(readTracery('{"n":')).toBeNull(); expect(readTracery('[]')).toBeNull()
    const odd = readTracery('{"n":900,"strokes":[{"kind":"circle","c":[1,"x"]},{"kind":"circle","c":[9,0],"r":1e9},null,{"kind":"curve","a":[0,0],"b":[0,0]}],"rubbed":[3,[0,0]]}')!; expect(odd.n).toBe(24); expect(odd.strokes).toHaveLength(1); expect(() => solve(odd)).not.toThrow()
    const text = writeTracery(STARTS[2].design), d = readDesign({ ...DEFAULT, roseWest: text, roseArms: '{' })!; expect(d.roseWest).toBe(text); expect(d.roseArms).toBe('')
  })
  test('keeps touching what it touched when the number of repeats changes', () => { for (const id of ['twelve', 'sixteen', 'six']) for (const n of [8, 10, 14]) expect(solve(recount(STARTS.find(s => s.id === id)!.design, n)).loose, `${id} ${n}`).toHaveLength(0) })
})
describe('the hand', () => {
  const t = STARTS.find(s => s.id === 'flow')!.design
  test('finds the line under it and holds the copy it touched', () => {
    for (const f of turns(t)) { const as = moved(t.strokes[0], f), p = pathOf(as)[20], hit = strokeAt(t, p, 0.02)!; expect(hit.i).toBe(0); expect(solve({ ...t, strokes: [hit.as, ...t.strokes.slice(1)] }).cells).toHaveLength(solve(t).cells.length) }
  })
  test('is drawn to crossings, axes and circles that touch', () => {
    const six = made({}), s = solve(six); expect(snapPoint(six, s, [0.01, 0.01], 0.03).p).toEqual([0, 0]); expect(snapPoint(six, s, [0.01, 0.9], 0.03)).toEqual({ p: [0, 0.9], why: 'an axis' })
    expect(snapRadius(six, s, [0, 0], 0.32, 0.03).r).toBeCloseTo(1 / 3, 3)
  })
  test('bends a curve to where it is pulled', () => { for (const bend of [-0.7, 0.3, 1]) { const k = { kind: 'curve' as const, a: [0, 0] as P2, b: [0.4, 0.3] as P2, bend }; const q = pathOf(k); expect(bendTo({ ...k, bend: 0 }, q[16])).toBeCloseTo(bend, 1) } })
})
test('variations keep every line and can all be cut', () => {
  const rnd = chance(5), base = STARTS[0].design; let n = 0
  for (let i = 0; i < 60; i++) { const v = vary(base, rnd); if (!v) continue; n++; expect(v.strokes.slice(0, base.strokes.length)).toEqual(base.strokes); expect(solve(v).loose).toHaveLength(0) }
  expect(n).toBeGreaterThan(3)
})
describe('in the church', () => {
  const rose = writeTracery(STARTS.find(s => s.id === 'twelve')!.design)
  test('fits its round, with the middle as the hub and room for pictures', () => {
    const p = planDrawn(20, 5, rose)!; for (const h of p.holes) for (const [x, y] of h) expect(Math.hypot(x, y - 20)).toBeLessThan(5)
    expect(hubOf(p)).toBe(p.roses[0]); expect(roomIn(p)).toBeGreaterThanOrEqual(13); expect(planDrawn(20, 5, '')).toBeNull()
    for (const s of STARTS) expect(roomIn(planDrawn(20, 5, writeTracery(s.design))!), s.id).toBeGreaterThan(2)
  })
  test('stands in the front it was drawn for and no other', () => {
    const d = { ...DEFAULT, roseWest: rose }, l = lay(d); expect(ends(d, l, 'transept').rose).toEqual(ends(DEFAULT, l, 'transept').rose); expect(ends(d, l, 'west').rose).not.toEqual(ends(DEFAULT, l, 'west').rose)
  })
})
