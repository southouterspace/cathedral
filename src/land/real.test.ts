import { writeArrayBuffer } from 'geotiff'
import { describe, expect, it } from 'vitest'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { sunDirection } from '../view/sun'
import { LAND_DEFAULT, readLand } from './design'
import { openChart, readGrid, surveyFile } from './file'
import { abroad, heightOf, LEVELS, packHeights, REACH, readReal, unpackHeights, type Real } from './real'
import { Site } from './site'
import { colours, cutOut, degree, mercator, sample, soften, unmercator, type Survey } from './survey'

/** A hill 40 m high with a long slope to the east, on ground 100 m above the sea. */
const hill = (e: number, n: number) => 100 + 40 * Math.exp(-(e * e + n * n) / 90000) + e * 0.02
const survey: Survey = { height: hill, credit: 'test', grain: 1 }
const real = (turn = 90): Real => ({ name: 'Here', turn, credit: 'test', grain: 1, ...cutOut(survey, turn)! })

describe('ground of a real place', () => {
  it('turns the church to the compass', () => {
    const near = (a: [number, number], e: number, n: number) => { expect(a[0]).toBeCloseTo(e); expect(a[1]).toBeCloseTo(n) }
    // The altar is towards -z. Facing east, north is on its left, which is -x.
    near(abroad(0, -10, 90), 10, 0); near(abroad(-10, 0, 90), 0, 10)
    near(abroad(0, -10, 0), 0, 10); near(abroad(0, -10, 180), 0, -10); near(abroad(-10, 0, 0), -10, 0)
  })
  it('keeps heights through packing', () => {
    const r = real(), g = unpackHeights(r.heights)!
    expect(r.base).toBe(140); expect(r.heights.length).toBeLessThan(200000)
    for (const [x, z] of [[0, 0], [33, -71], [-150, 190], [400, -300], [-2000, 1500], [3000, 3000]]) { const [e, n] = abroad(x, z, 90); expect(Math.abs(heightOf(g, x, z) - (hill(e, n) - 140))).toBeLessThan(0.3) }
    expect(packHeights(g)).toBe(r.heights)
  })
  it('runs on without a jump where one grid hands over to the next, and past the last', () => {
    const g = unpackHeights(real().heights)!
    for (let d = 100; d < REACH[2] + 200; d += 0.5) expect(Math.abs(heightOf(g, d, 3) - heightOf(g, d + 0.5, 3))).toBeLessThan(0.25)
  })
  it('fills gaps from beside them, and gives nothing where the crossing has no height', () => {
    const cut = cutOut({ ...survey, height: (e, n) => (e > 100 ? NaN : hill(e, n)) }, 90)!, g = unpackHeights(cut.heights)!
    expect(Number.isFinite(heightOf(g, 0, -3000))).toBe(true); expect(cutOut({ ...survey, height: () => NaN }, 90)).toBeNull()
  })
  it('refuses a saved place that is broken', () => {
    expect(readReal({ ...real(), heights: 'abc' })).toBeUndefined(); expect(readReal({ ...real(), heights: '%%' })).toBeUndefined()
    expect(readLand({ ...LAND_DEFAULT, form: 'real' }).form).toBe('level')
    const back = readLand(JSON.parse(JSON.stringify({ ...LAND_DEFAULT, form: 'real', real: real(77) }))); expect(back.form).toBe('real'); expect(back.real).toEqual(real(77))
  })
  it('lies under the church, out to the horizon', () => {
    const s = new Site({ ...LAND_DEFAULT, form: 'real', real: real(), floor: 1 }, lay(DEFAULT), 'clay'), [e, n] = abroad(50, -120, 90)
    expect(s.found(50, -120)).toBeCloseTo(hill(e, n) - 140 - 1, 1); expect(Math.abs(s.found(0, -2500) - (hill(2500, 0) - 141))).toBeLessThan(0.4); expect(s.ends).toBeGreaterThan(3000)
  })
})

describe('surveys', () => {
  it('reads the worldwide set', () => {
    expect([...colours([128, 100, 128, 255, 127, 246, 0, 255])]).toEqual([100.5, -10])
    for (const [a, o] of [[48.4478, 1.4878], [-33.9, 151.2]]) { const [x, y] = mercator(a, o, 15), [b, p] = unmercator(x, y, 15); expect(b).toBeCloseTo(a, 8); expect(p).toBeCloseTo(o, 8) }
    expect(degree(45)[0]).toBeCloseTo(111132, -2); expect(degree(45)[1]).toBeCloseTo(78847, -2)
  })
  it('turns the steps of a coarse grid back into a slope', () => {
    const w = 40, d = Float32Array.from({ length: w * w }, (_, k) => Math.floor((k % w) / 5) * 5 + 2), s = soften(d, w, 2); for (let i = 7; i < 32; i++) expect(s[20 * w + i]).toBeCloseTo(i, 4)
  })
  it('reads between the points, and not beyond them', () => {
    const r = { w: 5, h: 5, data: Float32Array.from({ length: 25 }, (_, i) => (i % 5) * 2 + Math.floor(i / 5)), x: (u: number) => u, y: (v: number) => v }
    expect(sample(r, 2.5, 1.5)).toBeCloseTo(6.5); expect(sample(r, 9, 1)).toBeNaN()
  })
})

describe('GIS files', () => {
  const rows = Array.from({ length: 50 }, (_, j) => Array.from({ length: 60 }, (_, i) => 200 + i - j * 2))
  it('reads a plain grid, north at the top', () => {
    const c = readGrid('plot', `ncols 60\nnrows 50\nxllcorner 500000\nyllcorner 6000000\ncellsize 10\nNODATA_value -9999\n${rows.map(r => r.join(' ')).join('\n')}\n`), s = surveyFile(c, 0, 0)
    expect(c.half).toEqual([300, 250]); expect(c.where).toBeUndefined(); const a = s.height(0, 0, 0); expect(s.height(50, 0, 0) - a).toBeCloseTo(5); expect(s.height(0, 50, 0) - a).toBeCloseTo(10)
    expect(() => readGrid('x', 'hello')).toThrow(); expect(() => readGrid('x', 'ncols 60\nnrows 50\ncellsize 10\n1 2 3')).toThrow()
  })
  it('reads a GeoTIFF in degrees and in metres', async () => {
    const values = Float32Array.from(rows.flat()), tif = async (m: object) => openChart(new File([await writeArrayBuffer(values, { width: 60, height: 50, SampleFormat: [3], BitsPerSample: [32], ...m } as never) as ArrayBuffer], 'my dem.tif'))
    const d = await tif({ GTModelTypeGeoKey: 2, GeographicTypeGeoKey: 4326, ModelPixelScale: [0.0001, 0.0001, 0], ModelTiepoint: [0, 0, 0, 1.4848, 48.4503, 0] })
    expect(d.name).toBe('my dem'); const [lat, lon] = d.where!(0, 0); expect(lat).toBeCloseTo(48.4478, 5); expect(lon).toBeCloseTo(1.4878, 5); expect(d.half[1]).toBeCloseTo(278, 0); expect(d.half[0]).toBeCloseTo(222, 0)
    const m = await tif({ GTModelTypeGeoKey: 1, ProjectedCSTypeGeoKey: 2154, ModelPixelScale: [5, 5, 0], ModelTiepoint: [0, 0, 0, 600000, 6800000, 0] }); expect(m.half).toEqual([150, 125]); expect(m.where).toBeUndefined()
    const s = surveyFile(m, 0, 0); expect(s.height(25, 0, 0) - s.height(0, 0, 0)).toBeCloseTo(5)
  })
})

describe('sun over a real place', () => {
  it('follows the latitude and the way the church is turned', () => {
    const t = { place: 'chartres', month: 6, day: 21, hour: 9 } as Parameters<typeof sunDirection>[0], a = sunDirection(t)
    expect(sunDirection({ ...t, turn: 90 }).distanceTo(a)).toBeLessThan(1e-9); expect(sunDirection({ ...t, lat: 30 }).y).not.toBeCloseTo(a.y, 2)
    // Turned to face south, what lay to the south now lies ahead, at the altar.
    const noon = sunDirection({ ...t, hour: 12, turn: 180 }); expect(noon.z).toBeLessThan(-0.3); expect(noon.y).toBeCloseTo(sunDirection({ ...t, hour: 12 }).y)
    // The sun and the ground must turn alike: one direction on earth stays one direction.
    for (const turn of [0, 37, 200]) { const v = sunDirection({ ...t, turn }), [e, n] = abroad(v.x, v.z, turn), [e0, n0] = abroad(a.x, a.z, 90); expect(e).toBeCloseTo(e0); expect(n).toBeCloseTo(n0) }
  })
})
