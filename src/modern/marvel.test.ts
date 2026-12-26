import { describe, expect, it } from 'vitest'
import { analyseModern } from './analyse'
import { MODERN_SECTIONS } from './controls'
import { MODERN_PRESETS } from './design'
import { dream, marvel } from './marvel'
import { interior, modernMembers } from './members'
import { buildModern } from './shape'

describe('every ready design', () => {
  for (const p of MODERN_PRESETS) it(`${p.name} stands and can be drawn`, () => {
    const a = analyseModern(p.design)
    expect(a.checks.filter(c => c.status !== 'stands').map(c => `${c.part} ${c.safety.toFixed(2)}`)).toEqual([])
    const s = buildModern(p.design)
    let triangles = 0
    for (const set of s.sets) for (const g of [set.stone, set.glass]) {
      expect(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite), set.name).toBe(true)
      triangles += (g.idx.length / 3) * set.at.length
      // Every stone triangle faces the way its light is reckoned, or the inside would be seen from the outside.
      if (g === set.stone) {
        let wrong = 0, all = 0
        for (let i = 0; i < g.idx.length; i += 3) {
          const [i0, i1, i2] = [g.idx[i] * 3, g.idx[i + 1] * 3, g.idx[i + 2] * 3], P = g.pos, u = [0, 1, 2].map(k => P[i1 + k] - P[i0 + k]), v = [0, 1, 2].map(k => P[i2 + k] - P[i0 + k])
          const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = n[0] * g.nor[i0] + n[1] * g.nor[i0 + 1] + n[2] * g.nor[i0 + 2], size = Math.hypot(...n)
          all += size; if (dot < 0) wrong += size
        }
        expect(wrong / all, set.name).toBeLessThan(0.03)
      }
    }
    expect(triangles).toBeLessThan(4e6)
  })
  it('turns columns outwards and vaults down', () => {
    const s = buildModern(MODERN_PRESETS[0].design), up = (name: string, part: number) => { const g = s.sets.find(q => q.name === name)!.stone; let y = 0; g.kind.forEach((k, i) => { if (k % 32 === part) y += g.nor[i * 3 + 1] }); return y }
    expect(up('nave vault', 5)).toBeLessThan(0); expect(up('nave vault', 8)).toBeGreaterThan(0)
    // The flat ceiling under the tower must be seen from below.
    const t = s.sets.find(q => q.name === 'tower')!.stone, flat: number[] = []
    t.nor.forEach((n, i) => { if (i % 3 === 1 && Math.abs(n) > 0.999 && t.pos[i] === MODERN_PRESETS[0].design.towerFrom) flat.push(n) })
    expect(flat.length).toBeGreaterThan(0); expect(Math.max(...flat)).toBeLessThan(0)
    const g = s.sets.find(q => q.name === 'crossing columns')!.stone
    let out = 0
    for (let i = 0; i < g.pos.length; i += 3) out += Math.sign(g.pos[i] * g.nor[i] + g.pos[i + 2] * g.nor[i + 2])
    expect(out / (g.pos.length / 3)).toBeGreaterThan(0.9)
  })
  it('names each member once, in plain data', () => {
    for (const p of MODERN_PRESETS) {
      const m = modernMembers(p.design)
      expect(new Set(m.map(q => q.id)).size).toBe(m.length)
      expect(structuredClone(m)).toEqual(m)
      expect(interior(p.design).volume).toBeGreaterThan(0)
    }
  })
})

describe('the engineer', () => {
  it('makes a starved design stand without touching its spans or heights', () => {
    const weak = { ...MODERN_PRESETS[0].design, columnDiameter: 0.6, aisleDiameter: 0.5, vaultThickness: 0.12, towerWall: 0.3, footing: 3 }
    expect(analyseModern(weak).status).not.toBe('stands')
    const m = marvel(weak)
    expect(m.sound).toBe(true)
    for (const k of ['naveSpan', 'height', 'aisleSpan', 'aisleHeight', 'bayLength', 'towerHeight', 'points'] as const) expect(m.design[k]).toBe(weak[k])
  }, 20000)
  it('finds a sound church for spans and heights no mason could reach', () => {
    for (const w of [{ structure: 'forest', span: 20, height: 60, tower: 200 }, { structure: 'hall', span: 40, height: 40 }, { structure: 'hall', span: 220, height: 60 }, { structure: 'hall', span: 300, height: 200, steel: true }, { structure: 'forest', span: 24, height: 70, tower: 260, steel: true }] as const) {
      const m = dream(w)
      expect(m.sound, JSON.stringify(w)).toBe(true); expect(m.design.naveSpan).toBe(w.span); expect(m.design.height).toBe(w.height)
    }
  }, 30000)
})

it('gives every number of a design one control, with the ready designs inside its range', () => {
  const all = MODERN_SECTIONS.flatMap(s => s.controls), keys = all.map(c => c.key)
  expect(new Set(keys).size).toBe(keys.length)
  expect([...keys].sort()).toEqual(Object.keys(MODERN_PRESETS[0].design).sort())
  for (const p of MODERN_PRESETS) for (const c of all) {
    const v = p.design[c.key]
    if (c.kind === 'number' || c.kind === 'length' || c.kind === 'count') { if (v === 0 && c.zero) continue; expect(v, `${p.id} ${c.key}`).toBeGreaterThanOrEqual(c.range[0]); expect(v, `${p.id} ${c.key}`).toBeLessThanOrEqual(c.range[1]) }
    if (c.kind === 'choice') expect(c.options.map(o => o.value), c.key).toContain(v)
  }
})
