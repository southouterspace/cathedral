import { describe, expect, test } from 'vitest'
import type { P2 } from '../build/mesh'
import { ends } from '../build/front'
import { raise } from '../craft/furnish'
import { begin } from '../craft/church'
import { hubOf, roomIn } from '../model/glazing'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { readDesign } from '../model/store'
import { EDGES, PLAIN, readTracery, recount, writeTracery, type Stroke, type Tracery } from './design'
import { bendTo, moved, pathOf, snapPoint, snapRadius, strokeAt } from './hand'
import { at, nook, STARTS } from './library'
import { planDrawn } from './plan'
import { coreOf, moulding, shade, standOf } from './relief'
import { looseEnds, MOVES, namedLines, NoMove, placeAt, radiusFor, readBoard } from './moves'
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

describe('relief', () => {
  test('a wheel saved before there was any takes the usual relief, and odd values harm nothing', () => {
    const t = readTracery('{"n":6}')!; expect([t.relief, t.edge, t.stand]).toEqual([PLAIN.relief, PLAIN.edge, {}])
    const odd = readTracery('{"n":6,"relief":9,"edge":"x","stand":{"rim":"a","ring":-7},"strokes":[{"kind":"circle","c":[0,0],"r":0.3,"rise":5}]}')!; expect([odd.relief, odd.edge, odd.stand, odd.strokes[0].rise]).toEqual([1, 'hollow', { ring: -1 }, 1])
  })
  test('the rim stands before the ring, and a bar stands where it was set', () => {
    const s = solve(made({ strokes: [{ ...round([0, 0], 0.66), rise: -0.8 }] })), by = (r: number) => s.bars.filter(b => b.rise === r).length; expect(by(1)).toBe(1); expect(by(0.5)).toBe(6); expect(by(-0.8)).toBeGreaterThan(0)
    expect(solve(made({ strokes: [{ ...round([0, 0], 0.66), rise: -0.8 }] })).cells.map(c => c.holes)).toEqual(solve(made({ strokes: [round([0, 0], 0.66)] })).cells.map(c => c.holes))
  })
  test('bars never sink behind the net of the cusps, and flat stone has none', () => {
    for (const r of [0.1, 0.5, 1]) for (const e of EDGES) { expect(standOf(r, -1)).toBeGreaterThan(coreOf(r)); const m = moulding(e, 0.1, coreOf(r), standOf(r, 1), 1); expect(Math.max(...m.map(p => p[0]))).toBeCloseTo(standOf(r, 1)); expect(m[0][1]).toBeCloseTo(-m.at(-1)![1]) }
    expect(planDrawn(20, 5, writeTracery(made({ relief: 0 })))!.rims.some(r => r.cut)).toBe(false)
  })
  test('the picture of it is lighter towards the light than away from it', () => {
    const t = made({ edge: 'splay' }), p = shade(t, solve(t), 200), at = (x: number, y: number) => p[(Math.round((1.06 - y) / 0.0106) * 200 + Math.round((x + 1.06) / 0.0106)) * 4]; expect(at(-0.713, 0.713)).toBeGreaterThan(at(0.713, -0.713) + 20); expect(p[3]).toBe(0)
  })
  test('in the church every face of it looks outwards and has a place', () => {
    for (const edge of EDGES) {
      const w = begin(), r = raise({ ...w, design: { ...w.design, roseWest: writeTracery({ ...STARTS.find(s => s.id === 'sixteen')!.design, edge }) } }), pane = Object.values(r.b.groups).flatMap(g => g.pieces).find(p => p.pane === 'rose')!.geometry, g = Object.values(r.b.groups).flatMap(g => g.pieces).filter(p => p.part === 'rose' && p.finish === 'dressed').map(p => p.geometry).sort((a, b) => b.attributes.position.count - a.attributes.position.count)[0]
      const P = g.attributes.position, N = g.attributes.normal, I = g.index!; let wrong = 0, out = 0
      for (let i = 0; i < I.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => I.getX(i + k)), v = (q: number) => [P.getX(q), P.getY(q), P.getZ(q)], [p, q, s] = [a, b, c].map(v), u = q.map((x, k) => x - p[k]), w = s.map((x, k) => x - p[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 1e-6) continue; if ((n[0] * (N.getX(a) + N.getX(b)) + n[1] * (N.getY(a) + N.getY(b)) + n[2] * (N.getZ(a) + N.getZ(b))) / l < 0.2) wrong++ }
      pane.computeBoundingSphere(); const { center: { x: mid, y, z }, radius } = pane.boundingSphere!; let seen = 0
      // Cutting a pierced slab in triangles leaves slivers that may lie over one another, so what looks inwards is measured and not counted.
      for (let i = 0; i < I.count; i += 3) { const q = [0, 1, 2].map(k => I.getX(i + k)), v = q.map(j => [P.getX(j), P.getY(j), P.getZ(j)]); if (!v.flat().every(Number.isFinite)) out = Infinity; if (v.some(p => Math.hypot(p[1] - y, p[2] - z) > radius * 0.97)) continue; seen++; const nx = N.getX(q[0]), [a, b, c] = v, size = Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) / 2; if (Math.abs(nx) > 0.1 && nx * (a[0] - mid) < 0) out += size }
      expect([edge, wrong]).toEqual([edge, 0]); expect(out).toBeLessThan(0.02); expect(seen).toBeGreaterThan(5000)
    }
  })
})
describe('moves by name', () => {
  const go = (t: Tracery, ...m: [string, Record<string, unknown>][]) => m.reduce((t, [k, a]) => MOVES[k].make(t, solve(t), a).t, t), six = made({})
  test('places have names, and a near miss is drawn to the crossing beside it', () => {
    const s = solve(six); expect(placeAt(six, s, 'ring').p[1]).toBeCloseTo(2 / 3); expect(placeAt(six, s, '30.3@0.58').p[0]).toBeCloseTo(Math.sin(Math.PI / 6) * 0.57735, 3); expect(() => placeAt(six, s, 'left')).toThrow(NoMove)
    for (const x of readBoard(six, s, 5).crossings) expect(() => placeAt(six, s, x.at)).not.toThrow()
  })
  test('a circle finds its own size from what it touches, holds, or repeats', () => {
    const s = solve(six); expect(radiusFor(six, s, [0, 0], { touching: 'ring' })).toBeCloseTo(1 / 3); expect(radiusFor(six, s, [0, 0], { holding: 'ring' })).toBeCloseTo(1); expect(radiusFor(six, s, [0, 2 / 3], { touching: 'itself' })).toBeCloseTo(1 / 3); expect(radiusFor(six, s, at(30, 1 - nook(6).r), { touching: 'rim' })).toBeCloseTo(nook(6).r)
    expect(() => radiusFor(six, s, [0, 0], { touching: 'line 4' })).toThrow(/rim, ring/)
  })
  test('draws, changes, sets forward, rubs out, brings back, cusps and removes', () => {
    const t = go(six, ['circle', { middle: 'middle', through: 'ring', forward: -0.5 }], ['curve', { from: 'middle', to: 'touch', bend: 0.2 }]); expect(t.strokes).toHaveLength(2); expect(t.strokes[0].rise).toBe(-0.5); expect(looseEnds(t, solve(t))).toHaveLength(0)
    expect(go(t, ['change', { line: 'line 1', forward: 'usual' }]).strokes[0].rise).toBeUndefined(); expect(go(t, ['change', { line: 1, radius: 0.5 }]).strokes[1]).toEqual(t.strokes[1])
    const r = go(t, ['rub', { at: '0@0.667' }]); expect(r.rubbed).toHaveLength(1); expect(solve(r).cells.length).toBeLessThan(solve(t).cells.length); expect(go(r, ['restore', { at: 'all' }])).toEqual(t); expect(go(r, ['restore', { at: '0@0.667' }]).rubbed).toHaveLength(0)
    expect(go(six, ['cusp', { at: 'ring', foils: 5 }]).own).toHaveLength(1); expect(go(six, ['cusp', { at: 'ring', foils: 5 }], ['cusp', { at: '60@0.667', foils: 'as the others' }]).own).toHaveLength(0); expect(go(t, ['remove', { line: 2 }]).strokes).toHaveLength(1)
    expect(go(six, ['wheel', { relief: 1, edge: 'roll', rimForward: 0.2 }])).toMatchObject({ relief: 1, edge: 'roll', stand: { rim: 0.2 } }); expect(() => go(six, ['wheel', { edge: 'wavy' }])).toThrow(NoMove)
  })
  test('says which line reaches nothing, and where it could go', () => { const t = go(six, ['curve', { from: 'ring', to: '0@0.8' }]); expect(looseEnds(t, solve(t))[0]).toMatchObject({ line: 'line 1' }); expect(namedLines(t).map(l => l.name)).toEqual(['rim', 'ring', 'line 1']) })
})
