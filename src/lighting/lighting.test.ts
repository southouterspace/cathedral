import { describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { build } from '../build/church'
import { DEFAULT } from '../model/params'
import { LIGHTING_DEFAULT, readLighting, SCHEMES, STATIONS, isOutside } from './design'
import { across, beam, flux, intensity, lantern, luxOfUnit, peak, readIes, tint, writeIes } from './photometry'
import { place } from './place'
import { balance, frontLooks, glareAt, levelOn, loadOf, notes, skyOf, TARGET } from './figures'
import { eyes, survey } from './survey'
import { lit } from './trace'

describe('beams', () => {
  it('hold a thousand lumens and the angle they are named by', () => { for (const b of [8, 24, 60, 100]) { const w = beam(b); expect(flux(w)).toBeCloseTo(1000, 0); expect(Math.abs(across(w) - b)).toBeLessThan(b * 0.03) } expect(flux(lantern(0.5, 0.2))).toBeCloseTo(1000, 0) })
  it('are oval where they are told to be', () => { const w = beam(20, 60); expect(across(w, 0.5, 0)).toBeGreaterThan(54); expect(across(w, 0.5, Math.PI / 2)).toBeLessThan(23) })
  it('survive being written as an IES file and read again', () => {
    const w = beam(20, 60), back = readIes(writeIes('Test', w, 3210, 30)); if ('error' in back) throw new Error(back.error)
    expect(back.lumens).toBeGreaterThan(3130); expect(back.lumens).toBeLessThan(3290); expect(back.watts).toBe(30)
    expect(peak(back.web) / peak(w)).toBeCloseTo(1, 1); expect(intensity(back.web, 0.3, 0) / intensity(w, 0.3, 0)).toBeCloseTo(1, 1)
  })
  it('fill out a file that holds only a quarter of its beam', () => {
    const r = readIes(['IESNA:LM-63-1995', 'TILT=NONE', '1 1000 1 3 2 1 2 0 0 0', '1 1 20', '0 45 90', '0 90', '100 80 0', '100 20 0'].join('\n')); if ('error' in r) throw new Error(r.error)
    const at = (f: number) => intensity(r.web, Math.PI / 4, f); expect(at(0)).toBeCloseTo(at(Math.PI), 1); expect(at(Math.PI / 2)).toBeCloseTo(at(1.5 * Math.PI), 1); expect(at(0)).toBeGreaterThan(at(Math.PI / 2) * 2)
  })
  it('refuse files that make no sense', () => { for (const t of ['', 'hello', 'TILT=NONE\n1 2 3', 'IESNA\nTILT=NONE\n1 1 1 2 1 2 2 0 0 0 1 1 9 0 90 0 1 1']) expect('error' in readIes(t)).toBe(true) })
  it('are warmer when their kelvins are fewer', () => { expect(tint(2200)[0] / tint(2200)[2]).toBeGreaterThan(tint(3000)[0] / tint(3000)[2]); expect(tint(3000)[0]).toBeGreaterThan(tint(3000)[2]); expect(luxOfUnit(0)).toBeCloseTo(460, 0) })
})
describe('a design', () => {
  it('is kept whole when it is read back, and mended when it is broken', () => {
    for (const s of SCHEMES) expect(readLighting(JSON.parse(JSON.stringify(s.make())))).toEqual(s.make())
    expect(readLighting(null)).toEqual(LIGHTING_DEFAULT)
    const r = readLighting({ groups: [{ id: 'a', station: 'vault', beam: 1e9, lumens: 'x' }, { id: 'a', station: 'vault' }, { id: 'b', station: 'moon' }], scene: 'none', own: { 'zz/1': { off: true } } }); expect(r.groups).toHaveLength(1); expect(r.groups[0].beam).toBeLessThanOrEqual(120); expect(r.own).toEqual({})
  })
})
describe('a church lit', () => {
  const b = build(DEFAULT, 'church', 5, true), s = { scope: 'church', plan: b.plan, niches: b.niches, fitted: b.fitted }, lamps = place(LIGHTING_DEFAULT, DEFAULT, s), of = (k: string) => lamps.filter(l => l.station === k)
  it('has lights of every kind, each with its own name', () => { for (const k of STATIONS) expect(of(k).length, k).toBeGreaterThan(0); expect(new Set(lamps.map(l => l.id)).size).toBe(lamps.length); for (const l of lamps) expect([...l.at, ...l.aim].every(Number.isFinite), l.id).toBe(true) })
  it('puts its light where it is aimed', () => {
    const mean = (a: Float32Array) => a.reduce((x, y) => x + y, 0) / a.length, t0 = performance.now(), out: Record<string, unknown> = {}, r = Object.fromEntries(STATIONS.map(k => [k, lit(DEFAULT, of(k), isOutside(k))]))
    for (const k of STATIONS) out[k] = { n: of(k).length, ...Object.fromEntries(Object.entries(r[k].lux).map(([p, a]) => [p, +mean(a).toFixed(1)])), sky: +(r[k].sky / r[k].lumens).toFixed(3) }
    if (process.env.SHOW) writeFileSync(process.env.SHOW, Object.entries(out).map(([k, v]) => k + ' ' + JSON.stringify(v)).join('\n') + '\n' + (performance.now() - t0))
    const planes = survey(s), look = eyes(s), scene = (x: typeof LIGHTING_DEFAULT) => Object.fromEntries(planes.map(p => [p.id, +levelOn(x, r, p.id).mean.toFixed(1)]))
    const lines: string[] = []; for (const id of LIGHTING_DEFAULT.scenes.map(q => q.id)) { const x = { ...LIGHTING_DEFAULT, scene: id }; lines.push(`${id} ${JSON.stringify(scene(x))} ugr ${glareAt(x, r, look).map(e => e.ugr.toFixed(0))} W ${loadOf(x, lamps).watts.toFixed(0)} sky ${skyOf(x, r).toFixed(3)} front ${frontLooks(x, r).toFixed(1)} ${notes(x, r, planes, look).map(n => n.text).join(' ')}`) }
    const even = balance(LIGHTING_DEFAULT, r); lines.push(`balanced ${JSON.stringify(scene(even))} ${JSON.stringify(even.scenes[2].levels)}`); if (process.env.SHOW) writeFileSync(process.env.SHOW + '2', lines.join('\n'))
    for (const [p, t] of Object.entries(TARGET)) expect(levelOn(even, r, p).mean, p).toBeGreaterThan(t.lux * 0.85)
    // Uplights leave the floor dark, and the lights of the nave leave the vault dark.
    expect(mean(r.vault.lux.vault)).toBeGreaterThan(mean(r.vault.lux.nave) * 2); expect(mean(r.nave.lux.nave)).toBeGreaterThan(mean(r.nave.lux.vault) * 3); expect(mean(r.altar.lux.priest)).toBeGreaterThan(100); expect(mean(r.west.lux.front)).toBeGreaterThan(5)
    // No more light falls on the floor than left the lamps.
    const g = b.plan.g, area = (g.a * 2) * (b.plan.west - b.plan.corner); expect(mean(r.lanterns.lux.nave) * area).toBeLessThan(r.lanterns.lumens)
  }, 120000)
})
