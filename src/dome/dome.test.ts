import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { surfaces } from '../build/surfaces'
import { DEFAULT, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { readDesign } from '../model/store'
import { analyseChurch } from '../structure/church'
import { MODELS } from '../ui/begin'
import { SECTIONS, sectionFor } from '../ui/controls'
import { domeOf, flecheOf, pendentive, reach, shellOver, within } from './dome'
import { domeStands, lune } from './stand'

const small = { ...DEFAULT, naveBays: 3, choirBays: 1, transeptBays: 1 }, domes = MODELS.dome!.filter(m => m.patch.dome === 'yes'), of = (p: Partial<BayDesign>) => { const d = { ...small, ...p }, l = lay(d); return { d, l, g: l.g, D: l.dome! } }

describe('the shape of a dome', () => {
  it('stands in place of the flèche, and nothing of it is there without one', () => {
    expect(domeOf(small)).toBeNull(); expect(flecheOf({ ...small, dome: 'yes' })).toBe(0)
    const parts = (d: BayDesign) => new Set(Object.values(build(d, 'church', 5, true).groups).flatMap(g => g.pieces.map(p => p.part)))
    expect(parts(small).has('dome')).toBe(false); expect(parts({ ...small, dome: 'yes' }).has('dome')).toBe(true)
  })
  it('closes the corners from the great arches to the foot of its drum, for every plan', () => {
    for (const domePlan of ['round', 'eight', 'twelve', 'sixteen'] as const) {
      const { g, D } = of({ dome: 'yes', domePlan }), at = pendentive(g, D, 1, 0).at
      for (let i = 0; i <= 16; i++) { const [x, z] = at(i / 16), a = Math.atan2(z, x); expect(Math.hypot(x, z)).toBeCloseTo(D.R * reach(D.sides, a), 6) }
    }
  })
  it('knows indoors from out', () => {
    for (const m of domes) {
      const { D } = of(m.patch), mid = (D.shelf + D.spring) / 2
      expect(within(D, 0, D.crown - 0.3, 0), m.name).toBe(true); expect(within(D, D.R - 0.2, mid, 0), m.name).toBe(true)
      expect(within(D, D.R + D.wall + 0.1, mid, 0), m.name).toBe(false); expect(within(D, D.R * 0.5, D.outer.find(([r]) => r <= D.R * 0.5)![1] + 0.3, 0), m.name).toBe(false)
    }
  })
  it('keeps the second shell clear of the first', () => {
    for (const domeOuterRise of [0.7, 1.5, 3]) for (const domeSwell of [0, 30]) for (const domeRise of [0.6, 2]) {
      const { D } = of({ dome: 'yes', domeRise, domeShells: 'two', domeOuterRise, domeSwell })
      for (const [r, y] of D.outer) { const under = shellOver(D, r, 0); if (under !== null && r > D.eye) expect(y).toBeGreaterThan(under + D.shell) }
    }
  })
  it('draws every shape on offer with sound corners and lights that are open', () => {
    for (const m of domes) {
      const { d, D } = of(m.patch), b = build(d, 'church', 5), pieces = Object.values(b.groups).flatMap(g => g.pieces).filter(p => p.part === 'dome'); expect(pieces.length).toBeGreaterThan(3)
      for (const p of pieces) { const P = p.geometry.attributes.position.array, N = p.geometry.attributes.normal.array; expect(P.every(Number.isFinite), m.name).toBe(true); for (let i = 0; i < N.length; i += 3) if (!(Math.hypot(N[i], N[i + 1], N[i + 2]) > 0.5)) throw new Error(`${m.name}: a corner without a face`) }
      // A ray through the middle of a light, from inside to outside, meets no stone.
      const w = D.window!, y = (w.sill + w.spring) / 2, c = w.holes[0].reduce((s, q) => s + q[0], 0) / w.holes[0].length + ((D.per + 1) % 2) * D.R * Math.tan(Math.PI / (D.sides || 8)) / 2
      if (!w.petals) for (const p of pieces.filter(p => p.finish === 'dressed' || p.finish === 'wall')) {
        const P = p.geometry.attributes.position.array, I = p.geometry.index!.array, v = (t: number): [number, number, number] => [P[I[t] * 3], P[I[t] * 3 + 1], P[I[t] * 3 + 2]], s = (a: number[], b: number[]) => (b[2] - a[2]) * (y - a[1]) - (b[1] - a[1]) * (c + 0.003 - a[2])
        for (let t = 0; t < I.length; t += 3) { const q = [v(t), v(t + 1), v(t + 2)], k = [s(q[0], q[1]), s(q[1], q[2]), s(q[2], q[0])]; if (q[0][0] > 0 && (k.every(x => x > 0) || k.every(x => x < 0))) throw new Error(`${m.name}: stone across a window`) }
      }
    }
  })
})

describe('from the floor', () => {
  it('shows stone that faces down, whatever stands over the crossing', () => {
    for (const m of domes) {
      const { d, g } = of(m.patch), b = build(d, 'church', 5), sets = Object.entries(b.groups).filter(([k]) => k.startsWith('dome') || k === 'crossing')
      const spots = [[0.5, 0.3], [2.1, 3.2], [4.4, 1.7], [g.a - 0.5, 1.3], [g.a + 0.3, 2.4], [1.9, g.a - 0.4], [g.a - 1.2, g.a - 1.6]], best = spots.map(() => ({ y: 1e9, down: false }))
      for (const [, s] of sets) for (const at of s!.at) for (const p of s!.pieces) {
        const P = p.geometry.attributes.position.array, I = p.geometry.index!.array, c = Math.cos(at.turn), n = Math.sin(at.turn), v = (i: number) => { const x = P[i * 3], z = P[i * 3 + 2]; return [at.x + x * c + z * n, P[i * 3 + 1], at.z + z * c - x * n] }
        if (p.finish === 'glass') continue
        for (let t = 0; t < I.length; t += 3) {
          const A = v(I[t]), B = v(I[t + 1]), C = v(I[t + 2]); if (Math.max(A[1], B[1], C[1]) < g.spring + 1.5) continue
          spots.forEach(([x, z], k) => {
            const e = (a: number[], q: number[]) => (q[0] - a[0]) * (z - a[2]) - (q[2] - a[2]) * (x - a[0]), q = [e(A, B), e(B, C), e(C, A)]; if (!(q.every(w => w > 0) || q.every(w => w < 0))) return
            const y = (q[1] * A[1] + q[2] * B[1] + q[0] * C[1]) / (q[0] + q[1] + q[2]); if (y < best[k].y) best[k] = { y, down: q[0] > 0 }
          })
        }
      }
      // The eye may be open to the lantern, and everything else is closed.
      best.forEach((h, k) => expect(h.down, `${m.name}, over ${spots[k].map(x => x.toFixed(1)).join(', ')}`).toBe(true))
    }
  })
})

describe('how it stands', () => {
  it('finds the least thickness of a half sphere that the textbooks give', () => {
    // 0.0428 of the radius to its middle line, without any pull round the rings: Nodargi and Bisegna, 2021. See sources.md.
    const least = (() => { let a = 0.02, b = 0.1; for (let i = 0; i < 16; i++) { const t = (a + b) / 2; if (lune(1 - t / 2, 1 - t / 2, t, 2000).safety >= 1) b = t; else a = t } return b })()
    expect(least).toBeGreaterThan(0.0428 * 0.98); expect(least).toBeLessThan(0.0428 * 1.1)
  })
  it('holds up every shape on offer', () => { for (const m of domes) for (const c of analyseChurch({ ...DEFAULT, ...m.patch }).checks) expect(c.status, `${m.name}, ${c.label}`).toBe('stands') })
  it('spreads without its chain when the shell is heavy and the drum is slight', () => {
    const q = { dome: 'yes', domeRise: 1, domeWall: 2, domeDrum: 40, domeShell: 2 } as const, loose = of({ ...q, domeChain: 'none' }), tied = of({ ...q, domeChain: 'iron' })
    expect(domeStands(loose.d, loose.D, loose.l).wall).toBeLessThan(1); expect(domeStands(tied.d, tied.D, tied.l).wall).toBeGreaterThan(1.5)
  })
  it('pushes less the steeper it rises', () => { const push = [0.7, 1, 1.5].map(domeRise => { const q = of({ dome: 'yes', domeRise, domeShell: 3 }); return domeStands(q.d, q.D, q.l).push }); expect(push[0]).toBeGreaterThan(push[1]); expect(push[1]).toBeGreaterThan(push[2]) })
})

describe('the rest of the church', () => {
  it('opens the shell and its corners to mosaic in place of the crossing vault', () => {
    const at = (p: Partial<BayDesign>) => { const { d, g } = of(p), b = build(d, 'church', 5, true); return surfaces(d, { scope: 'church', dims: g, places: Object.fromEntries(Object.entries(b.groups).map(([k, s]) => [k, s!.at])) }).map(s => s.group) }
    const plain = at({}), domed = at({ dome: 'yes' })
    expect(plain).toContain('vault crossing'); expect(plain).not.toContain('dome'); expect(domed).not.toContain('vault crossing'); expect(domed.filter(g => g === 'dome')).toHaveLength(8); expect(domed.filter(g => g === 'pendentives')).toHaveLength(4)
  })
  it('keeps a dome through saving, and opens a church that was saved before there were domes', () => {
    const d = { ...DEFAULT, ...domes[3].patch }; expect(readDesign(JSON.parse(JSON.stringify(d)))).toEqual(d)
    const old = Object.fromEntries(Object.entries(DEFAULT).filter(([k]) => !k.startsWith('dome'))); expect(readDesign(old)).toEqual(DEFAULT); expect(readDesign({ ...d, domePlan: 'seven', domeWindows: 9999 })).toMatchObject({ domePlan: DEFAULT.domePlan, domeWindows: 64 })
  })
  it('has a control for every part of its shape, and puts away those that do nothing', () => {
    const keys = Object.keys(DEFAULT).filter(k => k.startsWith('dome')).sort(), shown = (p: Partial<BayDesign>) => sectionFor('dome', { ...DEFAULT, ...p }).controls.map(c => c.key)
    expect(SECTIONS.find(s => s.id === 'dome')!.controls.map(c => c.key).sort()).toEqual(keys)
    expect(shown({})).toEqual(['dome']); expect(shown({ dome: 'yes', domeInside: 'smooth' })).not.toContain('domeRibs'); expect(shown({ dome: 'yes', domeShells: 'one' })).not.toContain('domeSwell')
  })
})
