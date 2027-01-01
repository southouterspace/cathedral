import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { fromFile, toFile } from '../model/store'
import { analyse } from '../structure/analyse'
import { analyseChurch } from '../structure/church'
import { courses, finder } from './courses'
import { MASONRY_DEFAULT, readMasonry, shaping, type MasonryDesign } from './design'
import { criticise, mirrored, outline, readProfile, TEMPLATES, tidy, toDxf, toSvg, type TemplateKind } from './profile'
import { gradeOf } from './strength'
import { ARCHES, advise, archIn, billOf, cutArch, cutWindow, toCsv, type ArchId } from './cut'
import { countStones, curveOf, jointAt, voussoirs, webUv } from './stones'

const M = MASONRY_DEFAULT, set = (p: Partial<MasonryDesign>): MasonryDesign => ({ ...M, ...p })
const laid = (p: Partial<MasonryDesign> = {}, d: BayDesign = DEFAULT): BayDesign => ({ ...d, masonry: set(p) })

describe('courses', () => {
  it('repeat without a seam and keep their joints apart', () => {
    for (const bond of ['running', 'headers', 'random'] as const) for (const course of [0.2, 0.36, 0.6]) {
      const c = courses(set({ bond, course })); expect(c.rows.at(-1)!.y1).toBeCloseTo(c.tile, 9); expect(c.tile / c.rows.length).toBeCloseTo(course, 9)
      expect(c.lap, `${bond} ${course}`).toBeGreaterThan(0.04)
    }
    expect(courses(M).lap).toBeGreaterThan(M.course / 4)
  })
  it('find the stone under a point', () => {
    const c = courses(M), at = finder(c), row = c.rows[3], x = row.joints[1]
    expect(at(x, (row.y0 + row.y1) / 2).d).toBeCloseTo(0, 9); expect(at(x + 0.1, row.y0 + 0.05).d).toBeCloseTo(0.05, 9); expect(at(0.5, 0.1).id).not.toBe(at(0.5, row.y0 + 0.1).id)
  })
})
describe('arches', () => {
  it('have a joint at the crown, or a key across it', () => {
    const a = countStones(5, 0.36, 'joint'), b = countStones(5, 0.36, 'key')
    expect(jointAt(0, 5, a.n) % 1).toBe(0); expect(jointAt(5, 5, a.n) % 1).toBeCloseTo(0); expect(jointAt(0, 5, b.n) % 1).toBe(0.5); expect(jointAt(5, 5, b.n) % 1).toBeCloseTo(0)
  })
  it('are struck from centres that pass through foot and crown', () => { for (const [h, r] of [[3, 4], [3, 3], [4, 2]]) { const c = curveOf(h, r); expect(Math.hypot(h - c.cx, c.cy)).toBeCloseTo(c.R); expect(Math.hypot(c.cx, r - c.cy)).toBeCloseTo(c.R) } })
  it('lay the tas-de-charge level', () => {
    const path = Array.from({ length: 53 }, (_, i) => { const a = Math.PI * (1 - i / 52); return [Math.cos(a) * 5, Math.sin(a) * 5, 0] as [number, number, number] }), lay = voussoirs(laid({ tas: 3, course: 0.3 }), path, { tas: true })!
    // Two points at one height lie on one bed, whichever part of the arch they belong to.
    expect(lay(0, 0.45)).toBeCloseTo(lay(1, 0.45)); expect((lay(0, 0.3) / 0.4) % 1).toBeCloseTo(0, 6)
    expect(voussoirs(DEFAULT, path)).toBeUndefined()
  })
  it('run the webs level in the French way and leaning in the English', () => {
    const g = (x: number, s: number) => x * s, f = webUv('french', 5, 5, g), e = webUv('english', 5, 5, g)
    expect(f(2, 0)[1]).toBeCloseTo(f(4, 0)[1]); expect(Math.abs(e(2, 0)[1] - e(4, 0)[1])).toBeGreaterThan(0.5)
  })
})
describe('templates', () => {
  it('draw true curves, and run from the side to the nose', () => {
    const half = outline([{ x: 1, y: 0, bulge: 1 }, { x: 0, y: 0, bulge: 0 }]); for (const [x, y] of half) expect(Math.hypot(x - 0.5, y)).toBeCloseTo(0.5)
    for (const kind of Object.keys(TEMPLATES) as TemplateKind[]) for (const t of TEMPLATES[kind]) {
      const p = outline(t.nodes); expect(p.every(q => q.every(Number.isFinite)), t.id).toBe(true); expect(Math.max(...p.map(q => q[1])), `${kind} ${t.id}`).toBeLessThan(1.02); expect(Math.min(...p.map(q => q[0])), `${kind} ${t.id}`).toBeGreaterThan(-0.02); expect(tidy(kind, t.nodes)).toEqual(tidy(kind, tidy(kind, t.nodes))); expect(readProfile(kind, t.nodes)).not.toBeNull()
    }
    const r = TEMPLATES.rib[0].nodes, all = outline(mirrored(r)), n = all.length; for (let i = 0; i < n; i++) { expect(all[i][0]).toBeCloseTo(-all[n - 1 - i][0], 6); expect(all[i][1]).toBeCloseTo(all[n - 1 - i][1], 6) }
  })
  it('swell outwards when round and sink when hollow', () => {
    const at = (bulge: number) => outline([{ x: 0.5, y: 0, bulge }, { x: 0, y: 1, bulge: 0 }])[3]; const out = at(0.4), into = at(-0.4)
    expect(out[0] * 2 + out[1]).toBeGreaterThan(1); expect(into[0] * 2 + into[1]).toBeLessThan(1)
  })
  it('say what a mason would', () => {
    const ids = (k: TemplateKind, id: string, size: number) => criticise(k, TEMPLATES[k].find(t => t.id === id)!.nodes, size).map(c => c.id)
    expect(ids('string', 'drip', 0.3)).toEqual([]); expect(ids('string', 'bevel', 0.3)).toContain('throat'); expect(ids('rib', 'chamfer', 0.3)).toEqual([]); expect(ids('rib', 'fillet', 0.05)).toContain('small')
    expect(criticise('string', [{ x: 0, y: 0, bulge: 0 }, { x: 0.5, y: 0.9, bulge: 0 }, { x: 0, y: 1, bulge: 0 }], 0.3).map(c => c.id)).toContain('flat')
  })
  it('print at full size', () => {
    const p = TEMPLATES.rib[0].nodes, svg = toSvg('rib', p, 0.3, 'A <b>'); expect(svg).toContain('width="330.00mm"'); expect(svg).not.toContain('<b>')
    const dxf = toDxf('rib', p, 0.3); expect(dxf).toContain('150.00'); expect(dxf.trim().endsWith('EOF')).toBe(true); expect(dxf.split('\n').length % 2).toBe(1)
  })
})
describe('strength', () => {
  it('is unchanged where nothing is chosen, and by the plain choice', () => {
    expect(gradeOf(undefined, 10, 2).factor).toBe(1); expect(gradeOf(M, 10, 2).factor).toBe(1)
    for (const p of PRESETS) expect(analyseChurch({ ...p.design, masonry: M }).checks.map(c => c.safety)).toEqual(analyseChurch(p.design).checks.map(c => c.safety))
  })
  it('falls with a rubble heart and thick joints, and rises with good lime', () => {
    const f = (p: Partial<MasonryDesign>) => gradeOf(set(p), 10, 1.5).factor
    expect(f({ joint: 25 })).toBeLessThan(1); expect(f({ joint: 5 })).toBeCloseTo(1.2); expect(f({ joint: 2 })).toBe(f({ joint: 5 })); expect(f({ lime: 'hydraulic' })).toBeGreaterThan(1)
    expect(f({ heart: 'rubble' })).toBeLessThan(0.7); expect(f({ heart: 'rubble', through: 'no' })).toBeLessThan(f({ heart: 'rubble' })); expect(f({ heart: 'rubble', bed: 0.5 })).toBeGreaterThan(f({ heart: 'rubble' }))
    expect(gradeOf(set({ heart: 'rubble' }), 10).factor).toBe(1)
  })
  it('reaches the checks', () => { const pier = (d: BayDesign) => analyse(d).checks.find(c => c.part === 'pier')!.safety, high = { ...DEFAULT, pierDiameter: 4 }; expect(pier(laid({ heart: 'rubble', joint: 20 }, high))).toBeLessThan(pier(high)) })
})
describe('in the church', () => {
  const shape = (d: BayDesign) => { const b = build(d, 'church', 5); return Object.values(b.groups).flatMap(g => g.pieces) }
  it('cuts arches and single stones only where the masonry is set out, and keeps every pane and wall', () => {
    const a = shape(DEFAULT), b = shape(laid({ shafts: 'monolith' })); expect(a.some(p => p.finish === 'cut' || p.finish === 'whole')).toBe(false)
    for (const f of ['cut', 'whole'] as const) expect(b.some(p => p.finish === f)).toBe(true)
    const size = (l: typeof a) => l.reduce((s, p) => { p.geometry.computeBoundingBox(); return Math.max(s, p.geometry.boundingBox!.max.y) }, 0); expect(size(b)).toBeCloseTo(size(a))
    for (const p of b) for (const v of p.geometry.attributes.uv.array as Float32Array) if (!Number.isFinite(v)) throw new Error(`${p.part} ${p.finish}`)
    for (const p of b) for (const v of p.geometry.attributes.position.array as Float32Array) if (!Number.isFinite(v)) throw new Error(`${p.part} ${p.finish}`)
  })
  it('takes every template, and keeps the opening of the arcade', () => {
    const low = (d: BayDesign) => Math.min(...shape(d).filter(p => p.part === 'arcade').map(p => { const q = p.geometry.attributes.position.array as Float32Array; let m = 9; for (let i = 0; i < q.length; i += 3) if (q[i + 1] > 12) m = Math.min(m, Math.abs(q[i + 2])); return m })), plain = low(DEFAULT)
    for (const t of TEMPLATES.arch) expect(low(laid({ arch: t.nodes, rib: TEMPLATES.rib[1].nodes, string: TEMPLATES.string[0].nodes })), t.id).toBeGreaterThanOrEqual(plain - 0.02)
  })
})
describe('files', () => {
  it('keep the masonry, and mend what makes no sense', async () => {
    const m = set({ joint: 4, rib: TEMPLATES.rib[2].nodes }), back = fromFile(await toFile('x', DEFAULT, { masonry: m }).text())!; expect(back.masonry).toEqual(m)
    expect(readMasonry({ course: 99, tool: 'laser', rib: [1, 2], joint: NaN })).toEqual(set({ course: 0.7 })); expect(readMasonry(null)).toEqual(M)
    expect(shaping(set({ mortar: 'rose', tool: 'rubbed', heart: 'rubble' }))).toEqual(M)
  })
})
describe('the drawings', () => {
  const area = (p: [number, number][]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2)
  it('cut every arch into stones that fill it', () => {
    for (const id of Object.keys(ARCHES) as ArchId[]) for (const crown of ['joint', 'key'] as const) for (const p of PRESETS) {
      const a = archIn(p.design, id), c = cutArch(a.half, a.rise, a.depth, set({ crown, tas: 0 }), a.tas), k = curveOf(a.half, a.rise), strip = 2 * k.turn * (k.R + a.depth / 2) * a.depth, sum = c.stones.reduce((s, q) => s + area(q), 0)
      expect(c.stones.length % 2).toBe(crown === 'key' ? 1 : 0); expect(Math.abs(sum / strip - 1), `${id} ${crown} ${p.id}`).toBeLessThan(0.05); expect(c.stones.every(q => area(q) > 0.0005)).toBe(true)
    }
    expect(cutArch(5, 5, 0.3, set({ tas: 4 }), true).courses).toBe(4)
  })
  it('count and weigh the stones', () => {
    for (const p of PRESETS) { const b = billOf(p.design, M); expect(b.stones).toBeGreaterThan(300); expect(b.heaviest.heaviest).toBeGreaterThan(50); expect(b.lots.every(l => [l.stones, l.heaviest, l.volume, ...l.size].every(v => Number.isFinite(v) && v > 0))).toBe(true); expect(cutWindow(p.design).joints.length).toBeGreaterThan(1) }
    expect(billOf(DEFAULT, set({ heart: 'rubble' })).volume).toBeLessThan(billOf(DEFAULT, M).volume); expect(toCsv(DEFAULT, M).split('\n').length).toBeGreaterThan(8)
  })
  it('advise, and each remedy answers its own complaint', () => {
    for (const bad of [{ joint: 2 }, { pointing: 'proud' }, { heart: 'rubble', through: 'no' }, { tas: 0 }, { long: 1, bond: 'random', course: 0.6 }] as Partial<MasonryDesign>[]) for (const a of advise(DEFAULT, set(bad))) if (a.fix) expect(advise(DEFAULT, { ...set(bad), ...a.fix.to }).map(x => x.id), a.id).not.toContain(a.id)
    expect(advise(DEFAULT, M)).toEqual([])
  })
})
