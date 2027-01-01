import { describe, expect, it } from 'vitest'
import { buildBay } from '../build/bay'
import { build } from '../build/church'
import { greatSpots } from '../build/great'
import { packShape } from '../build/pack'
import { surfaces } from '../build/surfaces'
import { DEFAULT, derive, m, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { readDesign } from '../model/store'
import { analyse } from '../structure/analyse'
import { repair } from '../structure/repair'
import { indoors } from '../view/ground'
import { measures } from './stand'
import { bend, swell, waveOf } from './wave'

const waved = (p: Partial<BayDesign>): BayDesign => ({ ...DEFAULT, ...p }), g = derive(DEFAULT), conoid = waved({ waveTop: 2 }), both = waved({ waveFoot: 1, waveTop: 3, waveCount: 2, waveCountTop: 2 })
const wild = waved({ waveFoot: 2, waveTop: -1, waveCount: 1, waveCountTop: 3, waveSlideFoot: -80, waveSlideTop: 60, waveBreadth: 70, waveBoth: 60, waveRest: 0, waveBow: 1 }), sharp = waved({ waveFoot: 2, waveTop: 2, waveCount: 2, waveCountTop: 1, waveBreadth: -100, waveBoth: 100, waveSlideTop: 100 })
const check = (d: BayDesign) => analyse(d).checks.find(c => c.part === 'aisle')

describe('the shape of a waved wall', () => {
  it('has its own size at the foot and at the top, and stands still at the piers', () => {
    const w = waveOf(waved({ waveFoot: 1, waveTop: 3 }), g)!
    expect(swell(w, 0, 0)).toBeCloseTo(m(1)); expect(swell(w, w.high, 0)).toBeCloseTo(m(3))
    for (const y of [0, 5, w.high]) for (const z of [-g.L / 2, g.L / 2, g.L / 2 - 0.4]) expect(swell(w, y, z)).toBeCloseTo(0)
  })
  it('is ruled: every upright is a straight line', () => {
    const w = waveOf(both, g)!
    for (const z of [-2, -0.7, 0.3, 1.9]) expect(swell(w, w.high / 2, z)).toBeCloseTo((swell(w, 0, z) + swell(w, w.high, z)) / 2)
  })
  it.each([['plain', both], ['wild', wild], ['sharp', sharp]])('turns the faces with the wall: %s', (_, d) => {
    const w = waveOf(d, g)!, e = 1e-4, X = (x: number, y: number, z: number) => bend(w, x, y, z, [1, 0, 0])
    for (const [x, y, z] of [[w.x1, 4, 0.8], [(w.x0 + w.x1) / 2, 9, -1.3], [w.x1 + 0.5, 2, 2]]) {
      const n: [number, number, number] = [-0.6, 0.64, 0.48], from = [...n]; bend(w, x, y, z, n)
      // Two lines lying in the old face, carried along, must lie in the new one.
      for (const t of [[0.64, 0.6, 0], [0.48, 0, 0.6]]) { expect(t[0] * from[0] + t[1] * from[1] + t[2] * from[2]).toBeCloseTo(0); const d = X(x + t[0] * e, y + t[1] * e, z + t[2] * e) - X(x, y, z); expect((d / e) * n[0] + t[1] * n[1] + t[2] * n[2]).toBeCloseTo(0, 2) }
    }
  })
})

describe('every choice of the curve', () => {
  const at = (d: BayDesign, y: number, flip = false) => { const w = { ...waveOf(d, g)!, flip }; return Array.from({ length: 401 }, (_, i) => swell(w, y * w.high, (i / 400 - 0.5) * g.L)) }, top = (a: number[]) => a.indexOf(Math.max(...a)) / 400
  it('reaches exactly the size asked for, whatever its form, and never leaves its room', () => {
    for (const d of [both, sharp, waved({ waveFoot: 2, waveTop: 1, waveBoth: 50, waveBreadth: 80, waveSlideFoot: 50 })]) { const w = waveOf(d, g)!; for (const h of [0, 1]) expect(Math.max(...at(d, h).map(Math.abs))).toBeCloseTo(Math.abs((h ? w.top : w.foot).size), 2) }
    for (const d of [wild, sharp, waved({ waveFoot: 12, waveTop: -6, waveBow: 6, waveBoth: 100 })]) { const w = waveOf(d, g)!, all = [0, 0.3, 0.5, 0.7, 1].flatMap(h => at(d, h)); expect(Math.max(...all)).toBeLessThan(g.bd); expect(Math.min(...all)).toBeGreaterThan(-0.31 * (w.x1 - w.x0)) }
  })
  it('counts foot and top apart', () => { const d = waved({ waveFoot: 1, waveTop: 1, waveCount: 1, waveCountTop: 3 }), peaks = (a: number[]) => a.filter((v, i) => i && v > a[i - 1] && v >= (a[i + 1] ?? 9)).length; expect(peaks(at(d, 0))).toBe(1); expect(peaks(at(d, 1))).toBe(3) })
  it('slides a crest along the wall, away from the crossing above 0', () => { const d = waved({ waveFoot: 1, waveTop: 1, waveSlideFoot: -70, waveSlideTop: 70 }); expect(top(at(d, 0))).toBeLessThan(0.4); expect(top(at(d, 1))).toBeGreaterThan(0.6); expect(top(at(d, 1, true))).toBeLessThan(0.4) })
  it('broadens and narrows the crests', () => { const mean = (b: number) => at(waved({ waveFoot: 1, waveBreadth: b }), 0).reduce((a, v) => a + v, 0); expect(mean(80)).toBeGreaterThan(mean(0) * 1.15); expect(mean(-80)).toBeLessThan(mean(0) * 0.85) })
  it('goes as far in as out by turns', () => { const a = at(waved({ waveFoot: 1, waveBoth: 100 }), 0); expect(Math.max(...a)).toBeCloseTo(m(1), 2); expect(Math.min(...a)).toBeCloseTo(-m(1), 2) })
  it('bows at half height and not at foot or head', () => { const d = waved({ waveBow: 1 }); expect(Math.max(...at(d, 0.5))).toBeCloseTo(m(1), 2); expect(Math.max(...at(d, 0), ...at(d, 1))).toBeCloseTo(0) })
  it('keeps the church alike on both sides, and tells indoors by the same curve', () => {
    for (const scope of ['church', 'bay'] as const) {
      const d = waved({ waveFoot: 3, waveTop: 3, waveSlideFoot: 90, waveSlideTop: 90 }), s = packShape(d, scope, 1), w = waveOf(d, g)!, groups = Object.entries(s.places).filter(([k]) => k === 'aisle' || k === 'aisle 1'); expect(groups.length).toBe(2)
      for (const [k, at] of groups) for (const p of at) for (const z of [-2, -1, 1, 2]) {
        const out = swell({ ...w, flip: k === 'aisle 1' }, 3, z), c = Math.cos(p.turn), q = Math.sin(p.turn)
        for (const by of [-0.05, 0.05]) { const x = g.outer + 0.2 + out + by; if (s.scope === 'church' && s.plan.beside) continue; expect(indoors(s, x * c + z * q + p.x, 3, z * c - x * q + p.z)).toBe(by < 0) }
      }
    }
  })
  it('reads designs saved before the top had its own count', () => { const { waveCountTop: _, ...old } = waved({ waveFoot: 1, waveCount: 3 }); expect(readDesign(old)!.waveCountTop).toBe(3) })
})

describe('the stone of it', () => {
  it('is untouched while both waves are 0', () => { expect(check(DEFAULT)).toBeUndefined(); expect(packShape(waved({ waveCount: 3, waveSlideTop: 50, waveBoth: 50, waveCore: 'tendons' }), 'bay', 1).stone).toEqual(packShape(DEFAULT, 'bay', 1).stone) })
  it.each([['waved head', conoid], ['both', both], ['inwards', waved({ waveFoot: 1, waveTop: -2, waveCount: 3, waveCountTop: 3 })], ['wild', wild], ['sharp', sharp], ['brutal', waved({ waveFoot: 12, waveTop: -6, waveCount: 6, waveCountTop: 6, waveBow: 6, waveBoth: 100 })]])('%s: whole, facing the right way, on the wall', (_, d) => {
    const w = waveOf(d, g)!, face = g.outer - g.outerWall / 2; let most = 0
    for (const p of buildBay(d).aisle) {
      const P = p.geometry.attributes.position.array, M = p.geometry.attributes.normal.array, I = p.geometry.index!.array; let good = 0, all = 0
      expect(P.every(Number.isFinite) && M.every(Number.isFinite)).toBe(true); expect(Math.max(...Array.from({ length: P.length / 3 }, (_, i) => Math.abs(Math.hypot(M[i * 3], M[i * 3 + 1], M[i * 3 + 2]) - 1)).slice(0, 20000))).toBeLessThan(0.01)
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        if (Math.hypot(...n) < 1e-5) continue
        all++; if (n[0] * M[a] + n[1] * M[a + 1] + n[2] * M[a + 2] > 0) good++
      }
      expect(good / Math.max(1, all), p.part + p.finish).toBeGreaterThan(0.97)
      if (p.part === 'aisle' && p.finish === 'wall') for (let i = 0; i < P.length; i += 3) { const x = P[i] - swell(w, P[i + 1], P[i + 2]); most = Math.max(most, face - x, x - face - g.outerWall) }
    }
    expect(most).toBeLessThan(1e-4)
  })
  it('keeps the walls straight under the towers, and tells indoors from outdoors by the wave', () => {
    const d = waved({ waveFoot: 3, waveTop: 3 }), b = build(d, 'church', 1, true), l = b.plan
    expect(b.groups['aisle 0'].at.length).toBe(2); expect(b.groups['aisle 0'].at.every(p => p.z > l.west - g.L)).toBe(true)
    const s = packShape(d, 'church', 1), x = g.outer + 0.8, mid = l.corner + g.L / 2
    expect(indoors(s, x, 3, mid)).toBe(true); expect(indoors(s, x, 3, l.corner + g.L)).toBe(false); expect(indoors(s, x, 3, l.west - g.L / 2)).toBe(false); expect(indoors(packShape(DEFAULT, 'church', 1), x, 3, mid)).toBe(false)
  })
  it('tells indoors from outdoors by the wave where the bays stand alone', () => {
    const s = packShape(waved({ waveFoot: 3, waveTop: 3 }), 'bay', 1), x = g.outer + 0.8
    for (const p of s.places.centre) { expect(indoors(s, x, 3, p.z)).toBe(true); expect(indoors(s, x, 3, p.z + g.L / 2)).toBe(false) }
  })
  it('carries statues and mosaics with it', () => {
    const d = waved({ waveFoot: 2, waveTop: 2 }), l = lay(d), was = greatSpots(DEFAULT, l), now = greatSpots(d, l), i = was.findIndex(s => s.id === 'aisle-south')
    expect(now[i].x).toBeGreaterThan(was[i].x + 0.3); expect(now.find(s => s.id === 'tower-south')).toEqual(was.find(s => s.id === 'tower-south'))
    const b = build(d, 'bay', 1, true), dado = surfaces(d, { scope: 'bay', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, v]) => [k, v.at])) }).find(s => s.group === 'dado')!
    expect(Math.max(...Array.from(dado.pos).filter((_, k) => k % 3 === 0).map(Math.abs))).toBeCloseTo(g.outer - g.outerWall / 2 + m(2), 1)
  })
})

describe('whether it stands', () => {
  it('weakens as the two waves part, and not as both grow', () => {
    const at = (waveFoot: number, waveTop: number) => check(waved({ waveFoot, waveTop }))!.safety
    expect(at(2, 2)).toBeGreaterThan(5); expect(at(0, 1)).toBeGreaterThan(at(0, 2)); expect(at(0, 2)).toBeCloseTo(at(2, 0)); expect(at(0, 4)).toBeLessThan(1)
  })
  it('bears more with tendons in it', () => { expect(check(waved({ waveTop: 4, waveCore: 'tendons' }))!.safety).toBeGreaterThan(check(waved({ waveTop: 4 }))!.safety) })
  it('is mended by drawing the top in', () => { const r = repair(waved({ waveTop: 4 })); expect(r.sound).toBe(true); expect(r.design.waveTop).toBeGreaterThan(0); expect(r.design.waveTop).toBeLessThan(4) })
  it('feels a bow, a count or a slide that parts foot from top', () => { const even = check(waved({ waveFoot: 2, waveTop: 2 }))!.safety; for (const p of [{ waveBow: 1.5 }, { waveCountTop: 2 }, { waveSlideTop: 90 }]) expect(check(waved({ waveFoot: 2, waveTop: 2, ...p }))!.safety).toBeLessThan(even) })
  it('mends any of them', () => { for (const d of [waved({ waveFoot: 4, waveTop: 4, waveCountTop: 3 }), waved({ waveBow: 4 }), wild]) { const r = repair(d); expect(r.analysis.checks.find(c => c.part === 'aisle')?.safety ?? 9).toBeGreaterThan(1.4) } })
  it('is stiffer than a straight wall', () => { const q = measures(conoid)!; expect(q.stiff[0]).toBeCloseTo(1); expect(q.stiff[1]).toBeGreaterThan(1.2); expect(q.thin).toBeLessThan(g.outerWall) })
})
